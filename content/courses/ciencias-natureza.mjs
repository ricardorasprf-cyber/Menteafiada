// Curso "Ciências da Natureza & Sustentabilidade" (pt-BR). Conteúdo original do Mente Afiada.
// Marcação das aulas: ver src/lib/lessonText.js.

export const course = {
  slug: "ciencias-natureza",
  title: "Ciências da Natureza & Sustentabilidade",
  description:
    "Do método científico às mudanças climáticas: células, ecossistemas, ciclos da natureza, biomas brasileiros, energia e atitudes sustentáveis. Cada aula traz exemplos do cotidiano e exercícios com resposta.",
  category: "Ciências",
  format: "Aulas em texto + exercícios com resposta",
  icon: "🌿",
  workload_hours: 4,
  is_pro: false,
};

export const lessons = [
  {
    title: "Como a ciência descobre as coisas",
    duration_minutes: 20,
    summary: `A ciência não é uma lista de fatos decorados: é um **jeito de investigar** o mundo. Qualquer pessoa pode usar esse método para tirar dúvidas do dia a dia.

## As etapas do método científico
1. **Observação:** notar um fato. "As plantas perto da janela crescem mais."
2. **Pergunta:** "A luz influencia o crescimento das plantas?"
3. **Hipótese:** uma resposta provisória que possa ser testada. "Plantas que recebem mais luz crescem mais."
4. **Experimento:** testar a hipótese de forma controlada.
5. **Análise e conclusão:** os resultados confirmam ou não a hipótese?
6. **Comunicação:** compartilhar o que foi feito para que outros possam repetir.

## Experimento controlado
Para saber se a luz faz diferença, monte dois grupos de plantas **iguais em tudo**, como vaso, terra, água e tipo de semente, e mude só a luz.
- **Grupo experimental:** recebe luz.
- **Grupo controle:** fica no escuro.
- O que você muda de propósito (a luz) é a **variável independente**. O que você mede (a altura da planta) é a **variável dependente**.

> Se você mudar duas coisas ao mesmo tempo, como luz e quantidade de água, não saberá qual delas causou o resultado.

## Hipótese, lei e teoria
- **Hipótese:** explicação provisória, ainda em teste.
- **Lei:** descreve um padrão que se repete, como a queda dos corpos.
- **Teoria:** explicação ampla, testada muitas vezes e apoiada por muitas evidências, como a teoria da evolução. Em ciência, "teoria" não quer dizer "palpite".

## Exercícios
**1.** Qual é a diferença entre observação e hipótese?
Resposta: A observação é um fato percebido ("as plantas da janela crescem mais"). A hipótese é uma explicação provisória que pode ser testada ("a luz faz as plantas crescerem mais").

**2.** Num teste sobre o efeito de um adubo, qual deve ser o grupo controle?
Resposta: Um grupo igual em tudo, mas sem o adubo. Assim, qualquer diferença pode ser atribuída ao adubo.

**3.** Por que um experimento deve mudar só uma variável por vez?
Resposta: Para saber exatamente qual fator causou o resultado. Com duas mudanças ao mesmo tempo, não dá para separar os efeitos.

**4.** "A evolução é só uma teoria." O que há de errado nessa frase?
Resposta: Em ciência, teoria é uma explicação ampla e muito testada, apoiada por muitas evidências. Não é um palpite.`,
  },
  {
    title: "Células: a base da vida",
    duration_minutes: 25,
    summary: `Todos os seres vivos são formados por **células**. Algumas bactérias têm uma única célula; o corpo humano tem trilhões delas.

## Procariontes e eucariontes
- **Procariontes:** células sem núcleo definido. O material genético fica solto no citoplasma. Exemplo: as bactérias.
- **Eucariontes:** células com núcleo, que guarda o DNA. Exemplos: animais, plantas, fungos e protozoários.

## Partes principais
- **Membrana plasmática:** envolve a célula e controla o que entra e o que sai.
- **Citoplasma:** o interior da célula, onde ficam as organelas.
- **Núcleo:** guarda o DNA, com as instruções para o funcionamento da célula.
- **Mitocôndrias:** fazem a respiração celular e liberam energia a partir da glicose.
- **Ribossomos:** produzem proteínas.

## Célula animal × célula vegetal
A célula vegetal tem três estruturas que a animal não tem:
- **parede celular**, que dá rigidez e sustentação;
- **cloroplastos**, onde acontece a fotossíntese;
- um **vacúolo** grande, que armazena água e substâncias.

> Uma forma de lembrar: as plantas produzem o próprio alimento (cloroplastos) e não têm esqueleto (a parede celular ajuda na sustentação).

## Fotossíntese e respiração
- **Fotossíntese**, nos cloroplastos: gás carbônico + água + luz → glicose + oxigênio.
- **Respiração celular**, nas mitocôndrias: glicose + oxigênio → gás carbônico + água + energia.

As plantas fazem os dois processos; os animais fazem só a respiração.

## Exercícios
**1.** Qual é a principal diferença entre células procariontes e eucariontes?
Resposta: As eucariontes têm núcleo definido, que guarda o DNA. Nas procariontes, como as bactérias, o DNA fica solto no citoplasma.

**2.** Cite duas estruturas exclusivas da célula vegetal.
Resposta: Duas entre parede celular, cloroplastos e o vacúolo grande.

**3.** Em que organela ocorre a respiração celular?
Resposta: Na mitocôndria.

**4.** As plantas respiram? Explique.
Resposta: Sim. Elas fazem a respiração celular o tempo todo, inclusive à noite. Durante o dia também fazem fotossíntese, que produz mais oxigênio do que a respiração consome.`,
  },
  {
    title: "Ecossistemas e cadeias alimentares",
    duration_minutes: 25,
    summary: `Um **ecossistema** reúne os seres vivos de um lugar (fatores **bióticos**) e o ambiente físico onde vivem, como água, solo, luz e temperatura (fatores **abióticos**).

## Quem é quem na cadeia alimentar
- **Produtores:** fazem o próprio alimento pela fotossíntese. Plantas e algas.
- **Consumidores primários:** comem os produtores. São os herbívoros, como o gafanhoto.
- **Consumidores secundários e terciários:** comem outros consumidores, como o sapo, a cobra e o gavião.
- **Decompositores:** fungos e bactérias que decompõem restos de seres vivos e devolvem nutrientes ao solo.

Exemplo de cadeia: capim → gafanhoto → sapo → cobra → gavião.

## Teias alimentares
Na natureza, um animal come vários tipos de alimento e serve de alimento para vários outros. As cadeias se cruzam e formam uma **teia alimentar**. Por isso, o sumiço de uma espécie afeta muitas outras.

## A energia diminui a cada nível
Em cada nível da cadeia, boa parte da energia é gasta pelo próprio ser vivo, para se mover, respirar e manter o corpo, ou se perde como calor. Em média, só cerca de **10%** passa para o nível seguinte. Por isso há muito mais capim do que gaviões.

> A energia flui num só sentido e se perde ao longo da cadeia. Os nutrientes, ao contrário, voltam ao ambiente graças aos decompositores.

## Relações entre os seres vivos
- **Predação:** um animal caça e come outro.
- **Competição:** disputa por alimento, território ou luz.
- **Mutualismo:** os dois ganham, como a abelha que se alimenta do néctar e poliniza a flor.
- **Parasitismo:** um ganha e o outro perde, como o carrapato no cachorro.

## Exercícios
**1.** Na cadeia milho → rato → cobra, quem é o consumidor secundário?
Resposta: A cobra, que come o rato, um consumidor primário.

**2.** O que aconteceria num ecossistema sem decompositores?
Resposta: Os restos de seres vivos se acumulariam e os nutrientes não voltariam ao solo. Com o tempo, faltariam nutrientes para os produtores.

**3.** Por que as cadeias alimentares costumam ter poucos níveis?
Resposta: Porque a cada nível só cerca de 10% da energia passa adiante. Depois de 4 ou 5 níveis, sobra pouca energia para sustentar mais um.

**4.** Abelha e flor: que tipo de relação é essa?
Resposta: Mutualismo, porque as duas espécies se beneficiam.`,
  },
  {
    title: "Os ciclos da água e do carbono",
    duration_minutes: 20,
    summary: `A matéria da Terra não se esgota: ela circula entre o ar, a água, o solo e os seres vivos. Esses caminhos são os **ciclos biogeoquímicos**.

## O ciclo da água
1. **Evaporação:** o calor do Sol transforma a água de rios, lagos e oceanos em vapor.
2. **Transpiração:** as plantas também liberam vapor pelas folhas.
3. **Condensação:** no alto, o vapor esfria e forma gotinhas, que são as nuvens.
4. **Precipitação:** a água volta como chuva, neve ou granizo.
5. **Infiltração e escoamento:** parte entra no solo e abastece os lençóis freáticos; parte escorre até os rios e o mar.

> Desmatamento e asfalto diminuem a infiltração. A água escorre mais rápido, o que aumenta as enchentes e reduz a recarga dos lençóis.

## Rios voadores
A Floresta Amazônica libera enormes quantidades de vapor pela transpiração. Esse vapor é levado pelos ventos e ajuda a formar chuvas em outras regiões do Brasil. São os chamados **rios voadores**.

## O ciclo do carbono
- As plantas retiram **gás carbônico (CO₂)** do ar na fotossíntese e o transformam em matéria orgânica.
- Os animais obtêm carbono ao comer plantas ou outros animais.
- A **respiração** e a **decomposição** devolvem CO₂ para o ar.
- Restos de seres vivos soterrados por milhões de anos viraram **combustíveis fósseis**: petróleo, carvão e gás natural.
- A **queima** desses combustíveis e as **queimadas** liberam o carbono armazenado, o que aumenta o CO₂ no ar.

## Exercícios
**1.** Em que etapa do ciclo da água as nuvens se formam?
Resposta: Na condensação, quando o vapor esfria e vira gotículas.

**2.** Como as plantas participam do ciclo da água?
Resposta: Pela transpiração, que libera vapor de água pelas folhas, e ajudando a água a se infiltrar no solo.

**3.** Cite um processo que retira CO₂ do ar e dois que devolvem.
Resposta: Retira: a fotossíntese. Devolvem: dois entre respiração, decomposição, queima de combustíveis fósseis e queimadas.

**4.** Por que cidades muito asfaltadas sofrem mais com enchentes?
Resposta: Porque o asfalto impede a infiltração. A água da chuva escorre toda de uma vez para ruas e rios.`,
  },
  {
    title: "Biodiversidade e biomas brasileiros",
    duration_minutes: 25,
    summary: `**Biodiversidade** é a variedade de vida: espécies, genes e ecossistemas. O Brasil está entre os países com maior biodiversidade do mundo.

## Os seis biomas do Brasil
- **Amazônia:** a maior floresta tropical do planeta, quente e úmida, com enorme diversidade de espécies e rios.
- **Cerrado:** savana com árvores de troncos retorcidos e raízes profundas. É chamado de "berço das águas", porque nele nascem rios de várias bacias importantes.
- **Mata Atlântica:** acompanha o litoral. É um dos biomas mais ameaçados, e restam poucos trechos da floresta original.
- **Caatinga:** clima semiárido, com plantas adaptadas à seca, como os cactos. Só existe no Brasil.
- **Pampa:** campos do Rio Grande do Sul, com vegetação rasteira e criação de gado.
- **Pantanal:** a maior planície alagável do mundo, com cheias e secas que marcam a vida dos animais.

## Adaptações
Os seres vivos têm características que os ajudam a sobreviver no ambiente onde vivem:
- O **mandacaru**, da Caatinga, guarda água no caule, e seus espinhos (folhas modificadas) reduzem a perda de água.
- As árvores do Cerrado têm **cascas grossas**, que protegem contra o fogo, e **raízes profundas**, que alcançam água no subsolo.

## Ameaças
- **Desmatamento** e **queimadas**, para abrir pasto, plantações ou garimpo.
- **Espécies invasoras**, trazidas de outros lugares, que competem com as nativas.
- **Poluição** e **caça ilegal**.

> Quando um bioma perde área, as espécies que só vivem nele podem ser extintas. A extinção é irreversível.

## Exercícios
**1.** Qual bioma existe apenas no Brasil e tem clima semiárido?
Resposta: A Caatinga.

**2.** Por que o Cerrado é chamado de "berço das águas"?
Resposta: Porque nele nascem rios que formam várias das grandes bacias hidrográficas do país.

**3.** Dê um exemplo de adaptação de uma planta à seca.
Resposta: O mandacaru armazena água no caule e tem espinhos no lugar das folhas, o que diminui a perda de água.

**4.** Cite duas ameaças à biodiversidade brasileira.
Resposta: Duas entre desmatamento, queimadas, espécies invasoras, poluição e caça ilegal.`,
  },
  {
    title: "Energia: fontes e transformações",
    duration_minutes: 20,
    summary: `A energia não é criada nem destruída: ela se **transforma**. Esse é o princípio da conservação da energia.

## Transformações do dia a dia
- **Ventilador:** energia elétrica → energia de movimento (cinética).
- **Painel solar:** energia luminosa → energia elétrica.
- **Corpo humano:** energia química dos alimentos → movimento e calor.
- **Usina hidrelétrica:** energia potencial da água represada → movimento das turbinas → energia elétrica.

> Em toda transformação, parte da energia vira calor, que não aproveitamos. Equipamentos mais **eficientes** desperdiçam menos.

## Fontes renováveis e não renováveis
- **Renováveis:** se repõem naturalmente em pouco tempo. Exemplos: hidrelétrica, solar, eólica (vento) e biomassa (bagaço de cana, por exemplo).
- **Não renováveis:** levam milhões de anos para se formar. Exemplos: petróleo, carvão mineral, gás natural e urânio, usado nas usinas nucleares.

## E o Brasil?
A matriz elétrica brasileira é majoritariamente renovável. As hidrelétricas são a maior fonte, e a energia eólica e a solar crescem a cada ano.

Nenhuma fonte é perfeita:
- **hidrelétricas** alagam grandes áreas e afetam rios e comunidades;
- a geração **eólica** e a **solar** variam com o vento e com a luz do dia;
- os **combustíveis fósseis** emitem gases de efeito estufa.

## Exercícios
**1.** Que transformação de energia acontece num liquidificador?
Resposta: Energia elétrica em energia de movimento das lâminas (e um pouco de calor e som).

**2.** Classifique como renovável ou não renovável: vento, petróleo, Sol, carvão.
Resposta: Renováveis: vento e Sol. Não renováveis: petróleo e carvão.

**3.** Por que se diz que a energia "não se perde, se transforma"?
Resposta: Pelo princípio da conservação da energia: a quantidade total se mantém, mas parte dela vira formas que não aproveitamos, como o calor.

**4.** Cite uma vantagem e uma desvantagem das hidrelétricas.
Resposta: Vantagem: fonte renovável, que emite pouco gás de efeito estufa ao gerar energia. Desvantagem: alagam grandes áreas, afetando ecossistemas e comunidades.`,
  },
  {
    title: "Efeito estufa e mudanças climáticas",
    duration_minutes: 25,
    summary: `## O efeito estufa natural
Parte do calor do Sol que chega à Terra volta para o espaço. Alguns gases da atmosfera, como o **gás carbônico (CO₂)**, o **metano (CH₄)** e o **vapor de água**, retêm parte desse calor. Esse é o **efeito estufa**.

Ele é natural e necessário: sem ele, a temperatura média da Terra ficaria bem abaixo de zero.

> O problema não é o efeito estufa existir, e sim ele ficar **mais forte** do que o normal.

## O que mudou
Desde a Revolução Industrial, a queima de combustíveis fósseis, o desmatamento, as queimadas e algumas atividades agropecuárias aumentaram muito a quantidade desses gases no ar. Mais gases retêm mais calor, e a temperatura média do planeta sobe: é o **aquecimento global**.

## Consequências
- Ondas de calor mais frequentes e intensas.
- Chuvas extremas em alguns lugares e secas longas em outros.
- Derretimento de geleiras e **aumento do nível do mar**.
- Riscos para a agricultura, a saúde e a biodiversidade.

## O que pode ser feito
- **Mitigação:** reduzir as emissões, com fontes renováveis, menos desmatamento, transporte público e eficiência energética.
- **Adaptação:** preparar as cidades e o campo para o que já está mudando, com drenagem, áreas verdes e culturas resistentes à seca.

## Exercícios
**1.** O efeito estufa é bom ou ruim? Explique.
Resposta: É natural e necessário para manter a Terra aquecida. O problema é a intensificação causada pelo aumento dos gases de efeito estufa, que leva ao aquecimento global.

**2.** Cite dois gases de efeito estufa.
Resposta: Dois entre gás carbônico (CO₂), metano (CH₄), vapor de água e óxido nitroso.

**3.** Como o desmatamento contribui para o aquecimento global?
Resposta: As árvores derrubadas deixam de retirar CO₂ do ar, e as queimadas liberam o carbono armazenado na madeira.

**4.** Qual é a diferença entre mitigação e adaptação?
Resposta: Mitigação é reduzir as emissões que causam o problema. Adaptação é se preparar para os efeitos que já estão acontecendo.`,
  },
  {
    title: "Sustentabilidade na prática e revisão",
    duration_minutes: 25,
    summary: `**Desenvolvimento sustentável** é atender às necessidades de hoje sem comprometer as das próximas gerações. Isso envolve o ambiente, a economia e a sociedade.

## Os 5 Rs
1. **Repensar:** eu preciso mesmo disso?
2. **Recusar:** dizer não a descartáveis desnecessários, como canudos e sacolas.
3. **Reduzir:** consumir menos água, energia e embalagens.
4. **Reutilizar:** dar novo uso a potes, roupas e papéis.
5. **Reciclar:** separar o lixo para que vire matéria-prima de novo.

> Reciclar é importante, mas é o último passo. Repensar e reduzir evitam que o resíduo exista.

## Atitudes que fazem diferença
- Fechar a torneira ao escovar os dentes e tomar banhos mais curtos.
- Trocar lâmpadas comuns por **LED** e desligar aparelhos da tomada.
- Separar o lixo reciclável e fazer **compostagem** dos restos de comida.
- Preferir transporte público, bicicleta ou caronas.
- Descartar pilhas, baterias e eletrônicos nos pontos de coleta.

## Desafios de revisão
**1.** Um aluno quer testar se música faz as plantas crescerem mais. Como deve montar o experimento?
Resposta: Dois grupos de plantas iguais em tudo (vaso, terra, água, luz). Só um grupo ouve música (experimental); o outro não (controle). Depois, comparar o crescimento.

**2.** Que organela as células animais não têm e que permite às plantas fazer fotossíntese?
Resposta: O cloroplasto.

**3.** Na cadeia capim → boi → ser humano, por que comer o boi aproveita menos energia do capim do que comer vegetais diretamente?
Resposta: Porque a cada nível só cerca de 10% da energia passa adiante. Comendo vegetais, estamos um nível mais perto dos produtores.

**4.** Por que a Amazônia influencia as chuvas em outras regiões do Brasil?
Resposta: Pela transpiração das árvores, que forma os "rios voadores": vapor levado pelos ventos que vira chuva em outras regiões.

**5.** Qual dos 5 Rs evita que o resíduo seja produzido?
Resposta: Repensar, recusar e reduzir. Os três atuam antes de o resíduo existir.

## Próximos passos
Escolha duas atitudes da lista e pratique durante uma semana. Depois, crie um quiz no Mente Afiada com o que aprendeu e desafie sua turma. Ao concluir todas as aulas, o seu certificado aparece na aba Certificados.`,
  },
];
