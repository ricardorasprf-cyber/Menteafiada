import { randomUUID } from 'node:crypto';
import { clerk } from '@clerk/testing/playwright';
import { expect, test } from '../fixtures/app.js';

function getSyntheticAccounts() {
  const creatorEmail = process.env.E2E_CREATOR_EMAIL;
  const participantEmail = process.env.E2E_PARTICIPANT_EMAIL;
  test.skip(
    !creatorEmail || !participantEmail,
    'Configure E2E_CREATOR_EMAIL e E2E_PARTICIPANT_EMAIL para executar a suíte de sala ao vivo.',
  );
  return { creatorEmail, participantEmail };
}

async function applyAppContextGuards(context, baseURL) {
  if (!process.env.NEXT_PUBLIC_SUPABASE_URL || !process.env.E2E_CLERK_HOST || !baseURL) {
    return;
  }
  const supabase = new URL(process.env.NEXT_PUBLIC_SUPABASE_URL);
  const origins = new Set([
    baseURL,
    supabase.origin,
    `https://${process.env.E2E_CLERK_HOST}`,
    'https://img.clerk.com',
    'https://fonts.googleapis.com',
    'https://fonts.gstatic.com',
  ]);
  await context.route('**/*', async (route) => {
    const url = new URL(route.request().url());
    const blocked =
      url.origin === baseURL &&
      /^\/(?:__clerk|api\/(?:clerk-proxy|cron|webhooks|chat|generate-quiz))(?:\/|$)/.test(
        url.pathname,
      );
    if (blocked || !origins.has(url.origin)) {
      await route.abort('blockedbyclient');
    } else {
      const response = await route.fetch({ maxRedirects: 0 });
      const target = response.headers().location;
      if (target && !origins.has(new URL(target, url).origin)) {
        await route.abort('blockedbyclient');
      } else {
        await route.fulfill({ response });
      }
    }
  });
  await context.routeWebSocket('**/*', async (socket) => {
    const url = new URL(socket.url());
    if (
      url.origin === supabase.origin.replace(/^https:/, 'wss:') ||
      url.origin === baseURL.replace(/^http:/, 'ws:')
    ) {
      socket.connectToServer();
    } else {
      await socket.close();
    }
  });
}

async function signInAs(page, emailAddress) {
  await page.goto('/');
  await clerk.signIn({
    page,
    emailAddress,
    setupClerkTestingTokenOptions: { frontendApiUrl: process.env.E2E_CLERK_HOST },
  });
}

async function createTeacherRoom(teacherPage, { isPublic = false } = {}) {
  await teacherPage.goto('/game/host');
  await expect(teacherPage.getByRole('heading', { name: /Nova Atividade/i })).toBeVisible();

  const arenaToggle = teacherPage.locator('#arenaToggle');
  if (isPublic) {
    await arenaToggle.check();
  } else {
    await arenaToggle.uncheck();
  }

  await teacherPage.getByRole('button', { name: /Criar Nova Sala/i }).click();
  const pinHeading = teacherPage.locator('main h1');
  await expect(pinHeading).toHaveText(/^\d{6}$/);
  return (await pinHeading.innerText()).trim();
}

async function endTeacherRoomIfOpen(teacherPage) {
  const endButton = teacherPage.getByRole('button', { name: /Encerrar Sala/i });
  if (await endButton.isVisible().catch(() => false)) {
    await endButton.click();
    await expect(teacherPage.getByRole('heading', { name: /PÓDIO FINAL/i })).toBeVisible();
  }
}

async function joinStudentByPin(studentPage, pin, studentName) {
  await studentPage.goto('/game/play');
  await studentPage.getByPlaceholder(/PIN/i).fill(pin);
  await studentPage.getByPlaceholder(/Nome ou Apelido/i).fill(studentName);
  await studentPage.getByRole('button', { name: /Entrar na Sala/i }).click();
  await expect(studentPage.getByText(`SALA PIN:`)).toBeVisible();
  await expect(studentPage.getByText(pin, { exact: true })).toBeVisible();
  await expect(studentPage.getByText(studentName, { exact: true })).toBeVisible();
}

test('1. abre /game/host sem sala ativa sem erros de console ou tela', async ({ page }) => {
  const { creatorEmail } = getSyntheticAccounts();
  const consoleErrors = [];
  const pageErrors = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') {
      consoleErrors.push(msg.text());
    }
  });
  page.on('pageerror', (error) => {
    pageErrors.push(error.message);
  });

  await signInAs(page, creatorEmail);
  const response = await page.goto('/game/host');
  expect(response?.ok()).toBe(true);
  await expect(page).toHaveURL(/\/game\/host\/?(?:[?#].*)?$/);
  await expect(page.getByRole('heading', { name: /Painel do Professor/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Nova Atividade/i })).toBeVisible();
  await expect(page.getByRole('button', { name: /Criar Nova Sala/i })).toBeVisible();

  expect(consoleErrors).toEqual([]);
  expect(pageErrors).toEqual([]);
});

test('2, 3, 4 e 6. cobre entrada após início, presença no QR Code, reconexão do aluno e nuvem de palavras ao vivo', async ({
  context,
  browser,
  baseURL,
}) => {
  const { creatorEmail, participantEmail } = getSyntheticAccounts();
  const studentContext = await browser.newContext();
  await applyAppContextGuards(studentContext, baseURL);

  const teacherPage = await context.newPage();
  const studentPage = await studentContext.newPage();
  const studentName = `Aluno QA ${randomUUID().slice(0, 6)}`;

  try {
    await Promise.all([
      signInAs(teacherPage, creatorEmail),
      signInAs(studentPage, participantEmail),
    ]);

    // Cenário 2: criação e início de partida antes da entrada do aluno
    const pin = await createTeacherRoom(teacherPage, { isPublic: false });
    await teacherPage.getByRole('button', { name: /Iniciar Partida/i }).click();
    await expect(teacherPage.getByText(/Questão\s+1\s+de\s+\d+/i)).toBeVisible();
    await expect(
      teacherPage.getByRole('button', { name: /Liberar Respostas \(Play\)/i }),
    ).toBeVisible();

    await joinStudentByPin(studentPage, pin, studentName);
    await expect(studentPage.getByText(/Questão\s+1\s+de\s+\d+/i)).toBeVisible();
    await expect(
      studentPage.getByText(/O professor ainda não liberou o tempo/i),
    ).toBeVisible();

    // Cenário 3: atualização da presença no QR Code (useRoomPresence)
    await teacherPage.getByRole('button', { name: /QR Code/i }).first().click();
    await expect(teacherPage.getByRole('heading', { name: /Entrada de Alunos/i })).toBeVisible();
    await studentPage.evaluate(() => window.dispatchEvent(new Event('focus')));
    await expect(teacherPage.getByText(/1\s*\/\s*.*alunos ativos na sala/i)).toBeVisible({
      timeout: 20000,
    });
    await expect(teacherPage.getByText(`👤 ${studentName}`)).toBeVisible();
    await teacherPage.getByRole('button', { name: '✕', exact: true }).click();

    // Cenário 4: saída e reconexão do aluno sem duplicar registro
    await studentPage.goto('/');
    await expect(studentPage).toHaveURL(/\/$/);
    await joinStudentByPin(studentPage, pin, studentName);
    await expect(studentPage.getByText(/Questão\s+1\s+de\s+\d+/i)).toBeVisible();
    await expect(
      teacherPage.getByRole('button', { name: /QR Code\s*\(1\//i }).first(),
    ).toBeVisible();

    // Cenário 6: nuvem de palavras em tempo real entre professor e aluno
    const cloudPrompt = `Tema QA ${randomUUID().slice(0, 6)}`;
    const submittedWord = `FOCO${randomUUID().slice(0, 4).toUpperCase()}`;

    await teacherPage.getByRole('button', { name: /Nuvem/i }).first().click();
    const teacherDialog = teacherPage.getByRole('dialog');
    await expect(
      teacherDialog.getByRole('heading', { name: /Iniciar Nuvem de Palavras com a Turma/i }),
    ).toBeVisible();
    await teacherDialog
      .getByLabel(/Pergunta ou Tema Disparador para os Alunos/i)
      .fill(cloudPrompt);
    await teacherDialog
      .getByRole('button', { name: /Projetar Nuvem de Palavras para Todos os Alunos/i })
      .click();

    const studentDialog = studentPage.getByRole('dialog');
    await expect(studentDialog.getByRole('heading', { name: cloudPrompt })).toBeVisible({
      timeout: 15000,
    });
    await studentDialog
      .getByLabel(/Digite uma palavra ou termo curto/i)
      .fill(submittedWord);
    await studentDialog.getByRole('button', { name: /Enviar Palavra/i }).click();

    await expect(
      teacherDialog.getByRole('listitem').filter({ hasText: submittedWord }),
    ).toBeVisible({ timeout: 15000 });
    await expect(
      studentDialog.getByRole('listitem').filter({ hasText: submittedWord }),
    ).toBeVisible();

    await teacherDialog.getByRole('button', { name: /Encerrar Nuvem/i }).click();
    await expect(teacherDialog).toHaveCount(0);
    await expect(studentDialog).toHaveCount(0);
  } finally {
    await endTeacherRoomIfOpen(teacherPage);
    await studentContext.close();
  }
});

test('5. lista sala pública AGUARDANDO na /arena e oculta sala privada', async ({
  context,
  browser,
  baseURL,
}) => {
  const { creatorEmail, participantEmail } = getSyntheticAccounts();
  const studentContext = await browser.newContext();
  await applyAppContextGuards(studentContext, baseURL);

  const teacherPage = await context.newPage();
  const studentPage = await studentContext.newPage();

  try {
    await Promise.all([
      signInAs(teacherPage, creatorEmail),
      signInAs(studentPage, participantEmail),
    ]);

    const privatePin = await createTeacherRoom(teacherPage, { isPublic: false });
    await studentPage.goto('/arena');
    const publicClassesSection = studentPage.getByRole('region', {
      name: /Salas públicas de professores/i,
    });
    await expect(publicClassesSection).toBeVisible();
    await expect(publicClassesSection.getByText(`PIN ${privatePin}`)).toHaveCount(0);

    await endTeacherRoomIfOpen(teacherPage);

    const publicPin = await createTeacherRoom(teacherPage, { isPublic: true });
    await expect(teacherPage.getByText(/Arena Pública/i)).toBeVisible();

    await studentPage.reload();
    const publicRoomLink = publicClassesSection.locator(
      `a[href="/game/play?pin=${encodeURIComponent(publicPin)}"]`,
    );
    await expect(publicRoomLink).toBeVisible({ timeout: 15000 });
    await expect(publicRoomLink).toContainText(`PIN ${publicPin}`);
    await expect(publicClassesSection.getByText(`PIN ${privatePin}`)).toHaveCount(0);
  } finally {
    await endTeacherRoomIfOpen(teacherPage);
    await studentContext.close();
  }
});
