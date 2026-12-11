import assert from 'node:assert/strict';
import test from 'node:test';
import { getProfileMenu } from '../../src/lib/profileMenu.js';

test('o menu prioriza os atalhos conforme o plano e mantém os destinos comuns', () => {
  const common = [
    '/', '/dashboard', '/dashboard/arena-de-questoes', '/game/play', '/game/host',
    '/arena', '/dashboard/courses', '/dashboard/achievements', '/planos', '/completar-perfil',
  ];
  const cases = [
    [{ plan: 'free' }, ['/dashboard', '/dashboard/arena-de-questoes', '/game/play', '/game/host'], []],
    [{ plan: 'student_pro' }, ['/dashboard/arena-de-questoes', '/dashboard', '/dashboard/courses', '/game/play', '/game/host'], []],
    [{ plan: 'creator_pro', isEducator: true }, ['/game/host', '/dashboard/quizzes', '/dashboard/creator', '/dashboard'], ['/dashboard/quizzes', '/dashboard/creator']],
    [{ plan: 'institutional', isManager: true, isEducator: true }, ['/dashboard/manager', '/game/host', '/dashboard/quizzes', '/dashboard'], ['/dashboard/manager', '/dashboard/quizzes', '/dashboard/creator']],
    [{ plan: 'owner', isOwner: true, isManager: true, isEducator: true }, ['/dashboard/owner', '/dashboard', '/game/host', '/dashboard/quizzes'], ['/dashboard/owner', '/dashboard/quizzes', '/dashboard/creator']],
  ];

  for (const [profile, priorities, management] of cases) {
    const [primary, secondary, account] = getProfileMenu(profile);
    assert.deepEqual(primary.map(({ href }) => href), priorities, profile.plan);
    assert.deepEqual(account.map(({ href }) => href), ['/planos', '/completar-perfil']);
    const links = [...primary, ...secondary, ...account].map(({ href }) => href);
    assert.deepEqual(links.sort(), [...common, ...management].sort(), profile.plan);
  }
});

test('o menu omite Início quando já está na página inicial', () => {
  const links = getProfileMenu({ plan: 'free', isHomePage: true }).flat();
  assert.ok(links.every(({ href }) => href !== '/'));
});
