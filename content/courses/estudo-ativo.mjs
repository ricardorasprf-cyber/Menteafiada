// Curso "Estudo Ativo & Memorização" (pt-BR). Conteúdo original do Mente Afiada.
// Marcação das aulas: ver src/lib/lessonText.js.

export const course = {
  slug: "estudo-ativo",
  title: "Estudo Ativo & Memorização",
  description:
    "Técnicas com base em pesquisas para aprender mais em menos tempo: recuperação ativa, repetição espaçada, intercalação, mapas mentais, método Cornell, Pomodoro e os cuidados com sono e foco. Cada aula termina com exercícios e uma tarefa prática.",
  category: "Desenvolvimento",
  format: "Aulas em texto + exercícios com resposta",
  icon: "🧠",
  workload_hours: 3,
  is_pro: false,
};

export const lessons = [
  {
    title: "Como a memória funciona e por que esquecemos",
    duration_minutes: 20,
    summary: `Antes de aprender técnicas de estudo, vale entender como o cérebro guarda informações.

## As etapas da memória
1. **Codificação:** a informação entra pela atenção. Se você estuda distraído, ela quase não é registrada.
2. **Armazenamento:** a informação é guardada. O sono ajuda a consolidar o que foi aprendido.
3. **Recuperação:** você busca a informação quando precisa, como numa prova.

Cada vez que você **recupera** uma lembrança, ela fica mais forte e mais fácil de acessar depois.

## A curva do esquecimento
No século XIX, o psicólogo alemão **Hermann Ebbinghaus** estudou a própria memória e mostrou que esquecemos rápido: boa parte do que aprendemos se perde nos primeiros dias, se não houver revisão.

A boa notícia: cada revisão "achata" a curva. Depois de algumas revisões bem espaçadas, a informação passa a durar muito mais.

> Esquecer é normal e não significa falta de inteligência. O segredo está em **como** e **quando** revisar.

## Estudo passivo × estudo ativo
- **Passivo:** reler o livro, grifar tudo, assistir à aula sem anotar. Dá sensação de domínio, mas a memória fica fraca.
- **Ativo:** responder perguntas, explicar com as próprias palavras, resolver exercícios. Dá mais trabalho, e é exatamente esse esforço que fixa o conteúdo.

## Exercícios
**1.** Quais são as três etapas da memória?
Resposta: Codificação, armazenamento e recuperação.

**2.** O que a curva do esquecimento mostra?
Resposta: Que esquecemos boa parte do que aprendemos nos primeiros dias, se não revisarmos, e que as revisões fazem a lembrança durar mais.

**3.** Por que reler o livro várias vezes dá uma falsa sensação de domínio?
Resposta: Porque o texto parece familiar, mas reconhecer não é o mesmo que lembrar. Sem tentar recuperar a informação, a memória fica fraca.

**4.** Dê dois exemplos de estudo ativo.
Resposta: Dois entre responder perguntas, fazer exercícios, explicar o conteúdo com as próprias palavras e criar flashcards.`,
  },
  {
    title: "Recuperação ativa: teste-se para aprender",
    duration_minutes: 20,
    summary: `A **recuperação ativa** consiste em tirar a informação da cabeça, sem olhar o material. Pesquisas em psicologia cognitiva mostram que se testar é uma das formas mais eficazes de estudar. É o chamado **efeito de testagem**.

## Como praticar
- **Perguntas no fim do capítulo:** feche o livro e responda.
- **Flashcards:** pergunta de um lado, resposta do outro. Tente responder antes de virar.
- **Folha em branco:** depois de estudar, escreva tudo o que lembra sobre o assunto. Depois compare com o material e complete o que faltou.
- **Quizzes:** responder a quizzes, como os do Mente Afiada, é recuperação ativa.

## Por que funciona
- O esforço de lembrar **fortalece** o caminho até a informação.
- Você descobre o que **ainda não sabe**, em vez de achar que sabe.
- O erro também ensina: quando você erra e confere a resposta logo em seguida, aprende com a correção.

> Errar durante o estudo é ótimo. Melhor errar no treino do que na prova.

## Dicas para bons flashcards
- Uma ideia por cartão.
- Use perguntas, não frases para completar decoradas sem entender.
- Escreva com as suas palavras.
- Inclua o "porquê": em vez de só "capital da Austrália?", pergunte também "por que a capital não é Sydney?".

## Exercícios
**1.** O que é o efeito de testagem?
Resposta: É o ganho de memória que acontece quando nos testamos, recuperando a informação sem olhar o material.

**2.** Como funciona a técnica da folha em branco?
Resposta: Depois de estudar, você escreve tudo o que lembra sem consultar o material. Em seguida, compara e completa o que faltou.

**3.** Por que errar durante o estudo pode ser bom?
Resposta: Porque mostra o que você ainda não sabe e, ao conferir a resposta certa logo depois, você aprende com a correção.

**4.** Qual é o problema de um flashcard com várias ideias ao mesmo tempo?
Resposta: Fica difícil saber o que você lembrou e o que esqueceu. Uma ideia por cartão torna a revisão mais precisa.`,
  },
  {
    title: "Repetição espaçada",
    duration_minutes: 20,
    summary: `Estudar 3 horas na véspera da prova rende menos do que estudar 1 hora em três dias diferentes. Esse é o **efeito do espaçamento**: revisões distribuídas no tempo fixam mais do que revisões concentradas.

## Por que espaçar funciona
Quando você revisa algo que **já começou a esquecer**, o cérebro precisa se esforçar para lembrar, e esse esforço fortalece a memória. Revisar o que está fresco na cabeça dá pouco resultado.

## Um calendário simples
Depois de estudar um conteúdo novo, revise:
1. no dia seguinte;
2. 3 dias depois;
3. 1 semana depois;
4. 2 semanas depois;
5. 1 mês depois.

Se errar muito numa revisão, volte a encurtar o intervalo. Se acertar fácil, pode aumentar.

> Combine as duas técnicas: cada revisão espaçada deve ser **ativa**, com perguntas ou flashcards, e não apenas uma releitura.

## Ferramentas
- **Caixa de Leitner:** caixas numeradas para flashcards. Acertou, o cartão avança para a caixa revisada com menos frequência; errou, volta para a primeira.
- **Aplicativos de flashcards** com repetição espaçada automática.
- **Agenda ou planilha:** anote a data de cada revisão.

## Exercícios
**1.** O que é o efeito do espaçamento?
Resposta: É o fato de que revisões distribuídas ao longo do tempo fixam mais o conteúdo do que o mesmo tempo de estudo concentrado num só dia.

**2.** Por que estudar tudo na véspera é pouco eficaz?
Resposta: Porque o conteúdo concentrado é esquecido rapidamente. Sem revisões espaçadas, a memória não se consolida.

**3.** Na caixa de Leitner, o que acontece com um cartão que você errou?
Resposta: Ele volta para a primeira caixa, que é revisada com mais frequência.

**4.** Você estudou frações na segunda-feira. Quando deveriam ser as duas primeiras revisões?
Resposta: Na terça-feira (dia seguinte) e na quinta-feira (3 dias depois).`,
  },
  {
    title: "Intercalação e elaboração",
    duration_minutes: 20,
    summary: `## Intercalação
Estudar em **blocos** é fazer 20 exercícios do mesmo tipo seguidos. **Intercalar** é misturar tipos diferentes: um de porcentagem, um de frações, um de equações, e assim por diante.

No começo, intercalar parece mais difícil e mais lento. Mas, como na prova os tipos de questão vêm misturados, você treina a habilidade mais importante: **reconhecer qual estratégia usar** em cada problema.

> Uma boa regra: primeiro aprenda o conteúdo em blocos; depois, nas revisões, misture.

## Elaboração
**Elaborar** é ligar a informação nova ao que você já sabe, fazendo perguntas como:
- **Por que** isso é verdade?
- **Como** isso se relaciona com o que estudei antes?
- **Onde** isso aparece no meu dia a dia?

Exemplo: em vez de decorar "a mitocôndria produz energia", pergunte por que as células musculares têm muitas mitocôndrias. (Porque os músculos gastam muita energia.)

## A técnica de Feynman
Inspirada no físico **Richard Feynman**:
1. Escolha um conceito.
2. Explique-o em voz alta como se fosse para uma criança de 12 anos.
3. Quando travar ou usar termos difíceis, volte ao material.
4. Simplifique a explicação e use exemplos.

Se você não consegue explicar com palavras simples, ainda não entendeu de verdade.

## Exercícios
**1.** Qual é a diferença entre estudar em blocos e intercalar?
Resposta: Em blocos, você faz vários exercícios do mesmo tipo seguidos. Intercalando, mistura tipos diferentes de exercícios.

**2.** Por que a intercalação ajuda na prova?
Resposta: Porque treina a habilidade de reconhecer qual estratégia usar, já que na prova as questões vêm misturadas.

**3.** Faça uma pergunta de elaboração sobre o fato "a água ferve a 100 °C ao nível do mar".
Resposta: Exemplo: "Por que a água ferve a uma temperatura menor no alto de uma montanha?" Outras perguntas de "por quê" ou "como" também valem.

**4.** O que fazer quando você trava ao explicar um conceito pela técnica de Feynman?
Resposta: Voltar ao material, entender a parte que faltou e simplificar a explicação.`,
  },
  {
    title: "Anotações que funcionam: Cornell e mapas mentais",
    duration_minutes: 25,
    summary: `Copiar tudo o que o professor fala não é estudar. Boas anotações **organizam** as ideias e já preparam a revisão ativa.

## O método Cornell
Divida a folha em três áreas:
- **Coluna da direita (larga):** anotações da aula, com frases curtas, abreviações e exemplos.
- **Coluna da esquerda (estreita):** depois da aula, escreva **perguntas** ou palavras-chave sobre cada trecho.
- **Rodapé:** um **resumo** de 2 a 3 frases com as ideias principais, escrito com as suas palavras.

Para revisar, cubra a coluna da direita e responda às perguntas da esquerda. É recuperação ativa pronta.

## Mapas mentais
Um **mapa mental** coloca o tema no centro e ramifica as ideias:
1. Escreva o tema central no meio da folha.
2. Puxe ramos com os subtemas principais.
3. De cada ramo, puxe ramos menores com detalhes e exemplos.
4. Use **palavras-chave**, cores e pequenos desenhos.

Eles são ótimos para ver as **relações** entre ideias e para revisar um capítulo inteiro de uma só vez.

> Os mapas mais úteis são feitos **de memória** e depois conferidos com o material. Copiar um mapa pronto é estudo passivo.

## Grifar com moderação
Grifar ajuda pouco se você marca o texto inteiro. Leia o parágrafo primeiro e grife só a ideia principal, ou, melhor ainda, transforme a ideia em uma pergunta.

## Exercícios
**1.** Quais são as três áreas da folha no método Cornell?
Resposta: A coluna larga das anotações, a coluna estreita das perguntas ou palavras-chave e o rodapé com o resumo.

**2.** Como revisar usando uma folha Cornell?
Resposta: Cobrindo as anotações e respondendo às perguntas da coluna da esquerda, sem olhar.

**3.** Por que é melhor fazer um mapa mental de memória?
Resposta: Porque montar o mapa sem olhar é recuperação ativa. Depois você confere e completa com o material.

**4.** Qual é o problema de grifar quase todo o texto?
Resposta: Nada se destaca e o grifo vira leitura passiva. Grife só a ideia principal ou transforme-a em pergunta.`,
  },
  {
    title: "Rotina de estudos e técnica Pomodoro",
    duration_minutes: 20,
    summary: `Constância vale mais do que maratonas. Estudar um pouco todos os dias rende mais do que estudar muito de vez em quando.

## A técnica Pomodoro
Criada por **Francesco Cirillo**, ela divide o estudo em blocos de foco:
1. Escolha uma tarefa específica.
2. Programe um cronômetro para **25 minutos** e estude sem interrupções.
3. Faça uma pausa de **5 minutos**: levante, beba água, alongue.
4. A cada 4 blocos, faça uma pausa maior, de 15 a 30 minutos.

> Os números são um ponto de partida. Se 25 minutos for pouco ou muito para você, ajuste, mas mantenha a ideia: foco total e pausas planejadas.

## Como montar a rotina
- **Defina horários fixos**, como se fossem compromissos.
- **Metas pequenas e concretas:** "resolver 10 exercícios de porcentagem" funciona melhor do que "estudar matemática".
- **Comece pelo mais difícil**, quando a energia está maior.
- **Reserve tempo para revisões** espaçadas, não só para conteúdo novo.
- **Acompanhe o progresso:** marque no calendário os dias estudados.

## Ambiente de estudo
- Celular longe ou no modo silencioso. Até um celular virado sobre a mesa atrapalha a concentração de muitas pessoas.
- Mesa organizada, com o material separado antes de começar.
- Boa iluminação e, se possível, sempre o mesmo lugar.

## Exercícios
**1.** Como funciona um ciclo da técnica Pomodoro?
Resposta: 25 minutos de foco total numa tarefa, seguidos de 5 minutos de pausa. A cada 4 ciclos, uma pausa maior.

**2.** Reescreva a meta "estudar história" de forma mais concreta.
Resposta: Exemplo: "Ler o capítulo sobre a Revolução Francesa e responder às 5 perguntas do final." Qualquer meta específica e verificável vale.

**3.** Por que começar pelo conteúdo mais difícil?
Resposta: Porque no início da sessão a energia e a concentração costumam estar maiores.

**4.** Cite duas atitudes que melhoram o ambiente de estudo.
Resposta: Duas entre deixar o celular longe, organizar a mesa, separar o material antes e ter boa iluminação.`,
  },
  {
    title: "Sono, foco e ansiedade em provas",
    duration_minutes: 20,
    summary: `Nenhuma técnica de estudo compensa noites mal dormidas. O corpo e a mente fazem parte do aprendizado.

## Sono e memória
Durante o sono, o cérebro **consolida** o que foi aprendido no dia, reforçando as memórias importantes. Por isso:
- Varar a noite estudando antes da prova costuma **piorar** o desempenho.
- Adolescentes geralmente precisam de mais horas de sono do que adultos.
- Telas logo antes de dormir atrapalham o sono. Tente desligá-las um tempo antes.

## Mito da multitarefa
Alternar entre estudar e responder mensagens não é fazer duas coisas ao mesmo tempo: é **trocar** de tarefa várias vezes. Cada troca custa atenção, e o estudo rende menos e cansa mais.

## Corpo em movimento
Atividade física regular melhora o humor, o sono e a concentração. Uma caminhada curta nas pausas já ajuda.

## Na hora da prova
1. **Leia todas as instruções** e veja quanto tempo tem.
2. **Comece pelas questões que sabe**, para ganhar confiança e garantir pontos.
3. **Marque as difíceis** e volte a elas depois.
4. **Controle o tempo** por blocos de questões.
5. **Revise** se sobrar tempo.

> Um pouco de nervosismo é normal e até ajuda a manter a atenção. Se a ansiedade apertar, respire devagar: inspire contando até 4, segure por 4 e solte o ar contando até 6.

## Exercícios
**1.** Por que dormir bem ajuda a aprender?
Resposta: Porque durante o sono o cérebro consolida as memórias do que foi estudado no dia.

**2.** Estudar ouvindo notificações do celular é multitarefa eficiente? Explique.
Resposta: Não. O cérebro troca de tarefa a cada notificação, e cada troca custa atenção. O estudo rende menos.

**3.** Por que começar a prova pelas questões que você sabe?
Resposta: Para ganhar confiança, garantir pontos e não perder tempo travado logo no início.

**4.** Descreva uma técnica rápida para controlar a ansiedade.
Resposta: Respiração lenta: inspirar contando até 4, segurar por 4 e soltar o ar contando até 6, repetindo algumas vezes.`,
  },
  {
    title: "Seu plano de estudos e revisão",
    duration_minutes: 25,
    summary: `Agora é hora de juntar tudo num plano que você consiga seguir de verdade.

## Passo a passo do plano
1. **Liste o que precisa estudar:** matérias, capítulos, conteúdos da prova.
2. **Veja quanto tempo tem:** dias até a prova e horas livres por dia.
3. **Distribua o conteúdo novo** pelos dias, sem lotar nenhum.
4. **Agende as revisões espaçadas:** 1 dia, 3 dias, 1 semana, 2 semanas.
5. **Use blocos Pomodoro** e metas concretas para cada sessão.
6. **Inclua folgas:** descanso também faz parte do plano.

## Exemplo de semana
- **Segunda:** conteúdo novo de matemática + flashcards de ciências.
- **Terça:** revisão ativa de matemática (dia seguinte) + conteúdo novo de português.
- **Quarta:** quiz misturado (intercalação) + conteúdo novo de história.
- **Quinta:** revisão de matemática (3 dias) + revisão de português.
- **Sexta:** folha em branco sobre história + exercícios variados.
- **Sábado:** simulado curto ou redação.
- **Domingo:** descanso.

> Planos perfeitos que você abandona no terceiro dia não servem. Comece pequeno e aumente aos poucos.

## Desafios de revisão
**1.** Qual técnica é mais eficaz: reler o resumo três vezes ou responder perguntas sobre ele sem olhar?
Resposta: Responder perguntas sem olhar. É recuperação ativa, que fortalece a memória muito mais do que a releitura.

**2.** Você tem 6 horas para estudar para uma prova daqui a uma semana. Como distribuir?
Resposta: Em sessões curtas ao longo de vários dias, por exemplo 1 hora por dia em 6 dias, com revisões espaçadas, em vez de 6 horas seguidas na véspera.

**3.** Ao revisar, você misturou exercícios de vários tipos. Que técnica usou?
Resposta: Intercalação.

**4.** Na véspera da prova, é melhor estudar até de madrugada ou dormir bem?
Resposta: Dormir bem. O sono consolida a memória e melhora a atenção no dia da prova.

**5.** Que técnica de anotação já deixa perguntas prontas para revisar?
Resposta: O método Cornell, com a coluna de perguntas à esquerda.

## Próximos passos
Monte o seu plano para as próximas duas semanas e use os quizzes do Mente Afiada como revisão ativa. Ao concluir todas as aulas, o seu certificado aparece na aba Certificados.`,
  },
];
