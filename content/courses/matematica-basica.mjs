// Curso "Matemática Básica & Raciocínio Lógico" (pt-BR). Conteúdo original do Mente Afiada.
// Publicado no banco pelo script scripts/publish-course.mjs (QA por padrão; produção só com --prod).
// Marcação das aulas: ver src/lib/lessonText.js.

export const course = {
  slug: "matematica-basica",
  title: "Matemática Básica & Raciocínio Lógico",
  description:
    "Revise as quatro operações, frações, decimais, porcentagem, regra de três, potências e raízes e aprenda um método para resolver problemas. Cada aula traz exemplos resolvidos e exercícios com resposta.",
  category: "Exatas",
  format: "Aulas em texto + exercícios com resposta",
  icon: "📐",
  workload_hours: 4,
  is_pro: false,
};

export const lessons = [
  {
    title: "As quatro operações e a ordem das contas",
    duration_minutes: 20,
    summary: `Uma mesma conta pode dar resultados diferentes se a ordem das operações não for respeitada. Quanto é **2 + 3 × 4**? Quem soma primeiro encontra 20, mas o resultado correto é **14**: a multiplicação vem antes da soma.

## A ordem certa
1. Parênteses ( ), depois colchetes [ ], depois chaves { }, sempre de dentro para fora.
2. Potências e raízes.
3. Multiplicações e divisões, na ordem em que aparecem, da esquerda para a direita.
4. Adições e subtrações, também da esquerda para a direita.

> Multiplicação e divisão têm a mesma prioridade. Não é "primeiro multiplica, depois divide": resolva a que aparecer primeiro, lendo da esquerda para a direita. O mesmo vale para soma e subtração.

## Exemplos resolvidos
**18 − 6 ÷ 2 × 3**
- Primeiro a divisão, que aparece antes: 6 ÷ 2 = 3.
- Depois a multiplicação: 3 × 3 = 9.
- Por fim, a subtração: 18 − 9 = **9**.

**(8 + 4) ÷ (5 − 2)**
- Parênteses: 8 + 4 = 12 e 5 − 2 = 3.
- Divisão: 12 ÷ 3 = **4**.

**2 × [10 − (3 + 1) × 2]**
- Parênteses de dentro: 3 + 1 = 4.
- Dentro dos colchetes, a multiplicação: 4 × 2 = 8; depois 10 − 8 = 2.
- Por fim: 2 × 2 = **4**.

## Exercícios
**1.** Calcule 5 + 2 × 6.
Resposta: 17. Primeiro 2 × 6 = 12; depois 5 + 12 = 17.

**2.** Calcule 20 ÷ 4 × 5.
Resposta: 25. Da esquerda para a direita: 20 ÷ 4 = 5; depois 5 × 5 = 25.

**3.** Calcule (7 − 3) × (2 + 8).
Resposta: 40. Parênteses: 4 e 10; depois 4 × 10 = 40.

**4.** Calcule 30 − 2 × [4 + (6 ÷ 3)].
Resposta: 18. 6 ÷ 3 = 2; 4 + 2 = 6; 2 × 6 = 12; 30 − 12 = 18.`,
  },
  {
    title: "Frações sem medo",
    duration_minutes: 25,
    summary: `Uma fração representa partes de um todo. Em **3/4**, o todo foi dividido em 4 partes iguais (o **denominador**) e pegamos 3 delas (o **numerador**).

## Frações equivalentes e simplificação
Multiplicar ou dividir o numerador e o denominador pelo mesmo número não muda o valor da fração: 1/2 = 2/4 = 4/8.

Simplificar é dividir os dois pelo mesmo número até não dar mais. Exemplo: **12/18**. Os dois são divisíveis por 6, então 12/18 = **2/3**.

## Somar e subtrair
- **Mesmo denominador:** some ou subtraia os numeradores e mantenha o denominador. 2/7 + 3/7 = **5/7**.
- **Denominadores diferentes:** primeiro deixe as frações com o mesmo denominador, usando o MMC (mínimo múltiplo comum).

Exemplo: **1/4 + 1/6**. O MMC de 4 e 6 é 12. Então 1/4 = 3/12 e 1/6 = 2/12, e a soma é 3/12 + 2/12 = **5/12**.

## Multiplicar e dividir
- **Multiplicar:** numerador vezes numerador e denominador vezes denominador. 2/3 × 3/5 = 6/15 = **2/5**.
- **Dividir:** mantenha a primeira fração e multiplique pelo inverso da segunda. 3/4 ÷ 1/2 = 3/4 × 2/1 = 6/4 = **3/2**.

## Fração de uma quantidade
Para calcular **2/5 de 30**: divida pelo denominador e multiplique pelo numerador. 30 ÷ 5 = 6 e 6 × 2 = **12**.

> Sempre que terminar uma conta com frações, veja se o resultado pode ser simplificado.

## Exercícios
**1.** Simplifique 15/25.
Resposta: 3/5. Dividindo os dois por 5.

**2.** Calcule 2/3 + 1/4.
Resposta: 11/12. O MMC de 3 e 4 é 12: 8/12 + 3/12 = 11/12.

**3.** Calcule 5/6 − 1/3.
Resposta: 1/2. 1/3 = 2/6; 5/6 − 2/6 = 3/6 = 1/2.

**4.** Quanto é 3/4 de 80?
Resposta: 60. 80 ÷ 4 = 20 e 20 × 3 = 60.

**5.** Calcule 2/5 ÷ 4.
Resposta: 1/10. 4 é o mesmo que 4/1, cujo inverso é 1/4: 2/5 × 1/4 = 2/20 = 1/10.`,
  },
  {
    title: "Números decimais",
    duration_minutes: 20,
    summary: `Os números decimais aparecem em preços, medidas e notas. Em **3,75** temos 3 inteiros, 7 décimos e 5 centésimos.

## De fração para decimal
Basta dividir o numerador pelo denominador:
- 1/4 = 1 ÷ 4 = **0,25**
- 3/5 = 3 ÷ 5 = **0,6**
- 1/3 = 0,333... (uma **dízima periódica**: o 3 se repete sem fim)

## Somar e subtrair
Coloque vírgula embaixo de vírgula e complete com zeros, se precisar.
- 12,5 + 3,75 = 12,50 + 3,75 = **16,25**
- 10 − 3,6 = 10,0 − 3,6 = **6,4**

## Multiplicar
Multiplique como se não houvesse vírgula e, no fim, conte quantas casas decimais os fatores têm juntos.

Exemplo: **2,5 × 1,2**. Sem vírgulas, 25 × 12 = 300. Os dois fatores têm uma casa decimal cada, ou seja, 2 casas no total: 3,00 = **3**.

## Multiplicar e dividir por 10, 100, 1000
Basta andar com a vírgula: para a direita ao multiplicar e para a esquerda ao dividir, uma casa para cada zero.
- 45,6 ÷ 10 = **4,56**
- 0,7 × 100 = **70**

## Comparar e arredondar
Para comparar, iguale o número de casas: 0,5 = 0,50, que é maior que 0,45.

Para arredondar, olhe o algarismo seguinte: se for 5 ou mais, aumente uma unidade. 3,46 com uma casa fica **3,5**; 2,749 com duas casas fica **2,75**.

> Um erro comum é achar que 0,45 é maior que 0,5 "porque 45 é maior que 5". Iguale as casas antes de comparar.

## Exercícios
**1.** Calcule 7,2 + 0,85.
Resposta: 8,05. 7,20 + 0,85 = 8,05.

**2.** Calcule 1,5 × 0,4.
Resposta: 0,6. 15 × 4 = 60; são 2 casas decimais no total, então 0,60 = 0,6.

**3.** Escreva 3/8 na forma decimal.
Resposta: 0,375. 3 ÷ 8 = 0,375.

**4.** Coloque em ordem crescente: 0,3; 0,25; 0,305.
Resposta: 0,25 < 0,3 < 0,305. Com três casas: 0,250; 0,300; 0,305.`,
  },
  {
    title: "Porcentagem no dia a dia",
    duration_minutes: 25,
    summary: `Porcentagem significa "por cem". **25%** é o mesmo que 25/100, ou seja, **0,25**.

## Calculando uma porcentagem
Multiplique a quantidade pela porcentagem na forma decimal: 20% de 150 = 0,20 × 150 = **30**.

Atalhos que ajudam no cálculo mental:
- **10%:** divida por 10. 10% de 80 = 8.
- **50%:** é a metade. **25%:** é a quarta parte.
- **1%:** divida por 100.
- Combine os atalhos: 15% de 80 = 10% (8) + 5% (4) = **12**.

## Aumentos e descontos
- **Aumento de 10%:** multiplique por 1,10. R$ 200 com aumento de 10% = 200 × 1,10 = **R$ 220**.
- **Desconto de 30%:** você paga 70%, então multiplique por 0,70. R$ 90 com 30% de desconto = 90 × 0,70 = **R$ 63**.

## Que porcentagem é?
Divida a parte pelo todo e multiplique por 100. 12 de 48 = 12 ÷ 48 = 0,25 = **25%**.

> Um aumento de 10% seguido de um desconto de 10% **não** traz o preço de volta. R$ 100 → R$ 110 → R$ 99. O desconto incide sobre o valor já aumentado.

## Exercícios
**1.** Quanto é 30% de 250?
Resposta: 75. 0,30 × 250 = 75.

**2.** Um produto de R$ 120 está com 25% de desconto. Quanto custa?
Resposta: R$ 90. 120 × 0,75 = 90.

**3.** Um salário de R$ 2.000 teve aumento de 5%. Qual é o novo valor?
Resposta: R$ 2.100. 2.000 × 1,05 = 2.100.

**4.** Um aluno acertou 18 de 24 questões. Qual foi a porcentagem de acerto?
Resposta: 75%. 18 ÷ 24 = 0,75.

**5.** Um preço subiu de R$ 80 para R$ 100. De quanto foi o aumento, em porcentagem?
Resposta: 25%. O aumento foi de R$ 20, e 20 ÷ 80 = 0,25. A conta é sempre sobre o valor inicial.`,
  },
  {
    title: "Razão, proporção e regra de três",
    duration_minutes: 25,
    summary: `## Razão
Razão é uma comparação por divisão. Numa turma com 12 meninas e 18 meninos, a razão entre meninas e meninos é 12/18 = **2/3**: para cada 2 meninas, há 3 meninos.

Escalas de mapas também são razões. Na escala **1:100 000**, 1 cm no mapa corresponde a 100 000 cm na realidade, ou seja, 1 km.

## Proporção
Proporção é a igualdade entre duas razões, como 2/3 = 4/6. Em toda proporção, os produtos cruzados são iguais: se a/b = c/d, então a × d = b × c.

## Regra de três direta
Use quando as duas grandezas crescem juntas: se uma dobra, a outra também dobra.

Exemplo: 3 kg de feijão custam R$ 12. Quanto custam 5 kg?
- Monte a proporção: 3/5 = 12/x.
- Produtos cruzados: 3 × x = 5 × 12, ou seja, 3x = 60.
- Então x = **R$ 20**.

## Regra de três inversa
Use quando uma grandeza aumenta e a outra diminui na mesma proporção.

Exemplo: 4 pedreiros constroem um muro em 6 dias. Em quantos dias 8 pedreiros fariam o mesmo muro?
- Mais pedreiros, menos dias: é inversa.
- Na inversa, multiplique em linha: 4 × 6 = 8 × x, então 24 = 8x.
- Logo, x = **3 dias**.

> Para saber se é direta ou inversa, pergunte: "se uma grandeza dobrar, a outra dobra ou cai pela metade?". Se dobrar, é direta; se cair pela metade, é inversa.

## Exercícios
**1.** Uma receita usa 2 xícaras de farinha para 8 pessoas. Quantas xícaras são necessárias para 20 pessoas?
Resposta: 5 xícaras. Direta: 2/8 = x/20, então 8x = 40 e x = 5.

**2.** Um carro a 60 km/h leva 3 horas numa viagem. Quanto tempo levaria a 90 km/h?
Resposta: 2 horas. Inversa: 60 × 3 = 90 × x, então 180 = 90x e x = 2.

**3.** Qual é a razão entre 15 e 25, na forma simplificada?
Resposta: 3/5. Dividindo os dois por 5.

**4.** Num mapa na escala 1:50 000, duas cidades estão a 4 cm uma da outra. Qual é a distância real?
Resposta: 2 km. 4 × 50 000 = 200 000 cm, que é o mesmo que 2 000 m, ou 2 km.`,
  },
  {
    title: "Potências e raízes",
    duration_minutes: 20,
    summary: `## Potência
Potência é uma multiplicação repetida. Em **2³** (lê-se "dois elevado ao cubo"), 2 é a **base** e 3 é o **expoente**: 2³ = 2 × 2 × 2 = **8**.

Casos que valem a pena guardar:
- Todo número elevado a 1 é ele mesmo: 7¹ = 7.
- Todo número diferente de zero elevado a 0 vale 1: 5⁰ = 1.
- Potências de 10: 10ⁿ é o 1 seguido de n zeros. 10⁴ = 10 000.
- Base negativa com expoente par dá resultado positivo: (−3)² = 9.

## Propriedades
- **Multiplicação de mesma base:** conserve a base e some os expoentes. 2³ × 2² = 2⁵ = **32**.
- **Divisão de mesma base:** conserve a base e subtraia os expoentes. 5⁴ ÷ 5² = 5² = **25**.
- **Potência de potência:** multiplique os expoentes. (3²)³ = 3⁶ = **729**.

## Raiz quadrada
A raiz quadrada responde à pergunta "que número, multiplicado por ele mesmo, dá este resultado?". √49 = **7**, porque 7 × 7 = 49.

Vale memorizar os quadrados perfeitos: 1, 4, 9, 16, 25, 36, 49, 64, 81, 100, 121 e 144.

Quando o número não é um quadrado perfeito, dá para estimar: √50 fica entre 7 e 8, bem perto de 7, porque 7² = 49. O valor é aproximadamente 7,07.

## Notação científica
Serve para escrever números muito grandes de forma curta: 3 500 000 = **3,5 × 10⁶**. O primeiro número fica entre 1 e 10, e o expoente conta quantas casas a vírgula andou.

## Exercícios
**1.** Calcule 3⁴.
Resposta: 81. 3 × 3 × 3 × 3 = 81.

**2.** Calcule 2⁴ × 2³.
Resposta: 128. Mesma base: 2⁷ = 128.

**3.** Calcule √144.
Resposta: 12. 12 × 12 = 144.

**4.** Calcule √81 + √16.
Resposta: 13. 9 + 4 = 13. Atenção: isso é diferente de √97.

**5.** Escreva 72 000 em notação científica.
Resposta: 7,2 × 10⁴. A vírgula andou 4 casas para a esquerda.`,
  },
  {
    title: "Como resolver problemas",
    duration_minutes: 25,
    summary: `Muita gente sabe fazer as contas, mas trava no enunciado. O matemático George Pólya propôs quatro passos que ajudam em qualquer problema.

## Os quatro passos
1. **Entender:** o que o problema pergunta? Quais dados ele dá? Reescreva com suas palavras.
2. **Planejar:** escolha uma estratégia, como fazer um desenho, montar uma tabela, testar valores, chamar o valor desconhecido de x ou resolver de trás para frente.
3. **Executar:** faça as contas com cuidado.
4. **Conferir:** o resultado responde à pergunta? Faz sentido? Coloque-o de volta no enunciado.

## Exemplo 1: usando x
Ana tem o dobro da idade de Bia, e juntas elas somam 36 anos. Quantos anos tem cada uma?
- Chame a idade de Bia de x. Então Ana tem 2x.
- x + 2x = 36, ou seja, 3x = 36, e x = 12.
- Bia tem **12** anos e Ana tem **24**. Conferindo: 24 + 12 = 36. ✓

## Exemplo 2: supondo que todos são iguais
Num estacionamento há 20 veículos, entre carros e motos, e 56 rodas no total. Quantos são carros?
- Se fossem todos motos, seriam 20 × 2 = 40 rodas.
- Faltam 56 − 40 = 16 rodas. Cada carro tem 2 rodas a mais que uma moto, então são 16 ÷ 2 = **8 carros** e 12 motos.
- Conferindo: 8 × 4 + 12 × 2 = 32 + 24 = 56. ✓

## Exemplo 3: de trás para frente
"Pensei num número, multipliquei por 3, somei 5 e deu 26." Desfaça as operações na ordem inversa: 26 − 5 = 21 e 21 ÷ 3 = **7**.

## Sequências lógicas
Procure a regra que leva de um termo ao seguinte:
- 2, 6, 18, 54, ... Cada termo é o anterior vezes 3, então o próximo é **162**.
- 1, 4, 9, 16, ... São os quadrados perfeitos, então o próximo é **25**.

> Se travar, teste valores pequenos ou faça um desenho. Entender o problema é metade da solução.

## Exercícios
**1.** Um número somado à sua metade dá 45. Que número é esse?
Resposta: 30. x + x/2 = 45, ou seja, 3x/2 = 45, e x = 30. Conferindo: 30 + 15 = 45.

**2.** Qual é o próximo número da sequência 3, 7, 15, 31, ...?
Resposta: 63. A regra é "vezes 2, mais 1": 31 × 2 + 1 = 63.

**3.** Numa fazenda há galinhas e vacas, com 30 cabeças e 80 patas no total. Quantas são vacas?
Resposta: 10 vacas. Se fossem todas galinhas, seriam 60 patas; sobram 20 patas, e cada vaca tem 2 patas a mais, então são 10 vacas e 20 galinhas. Conferindo: 40 + 40 = 80.

**4.** Pensei num número, subtraí 4, dividi por 2 e obtive 9. Em que número pensei?
Resposta: 22. De trás para frente: 9 × 2 = 18 e 18 + 4 = 22.`,
  },
  {
    title: "Revisão: desafios finais",
    duration_minutes: 30,
    summary: `Hora de juntar tudo o que você viu no curso. Tente resolver cada desafio antes de abrir a resposta, usando os quatro passos da aula anterior.

## Desafios
**1.** Calcule 3 + 4 × (10 − 6) ÷ 2.
Resposta: 11. Parênteses: 4. Depois, da esquerda para a direita: 4 × 4 = 16 e 16 ÷ 2 = 8. Por fim, 3 + 8 = 11.

**2.** Quanto é 3/5 de 2/3?
Resposta: 2/5. "De" indica multiplicação: 3/5 × 2/3 = 6/15 = 2/5.

**3.** Uma camiseta de R$ 60 está com 15% de desconto. Qual é o preço final?
Resposta: R$ 51. 60 × 0,85 = 51.

**4.** Cinco cadernos custam R$ 37,50. Quanto custam oito?
Resposta: R$ 60. Cada caderno custa 37,50 ÷ 5 = 7,50, e 7,50 × 8 = 60.

**5.** As notas de um aluno foram 6,5, 8,0 e 9,5. Qual é a média?
Resposta: 8,0. A média é a soma dividida pela quantidade de notas: (6,5 + 8,0 + 9,5) ÷ 3 = 24 ÷ 3 = 8,0.

**6.** Calcule 2⁵ − √64.
Resposta: 24. 32 − 8 = 24.

**7.** Seis torneiras enchem um tanque em 4 horas. Em quanto tempo oito torneiras iguais encheriam o mesmo tanque?
Resposta: 3 horas. Inversa: 6 × 4 = 8 × x, então 24 = 8x e x = 3.

**8.** Qual é o próximo número da sequência 1, 1, 2, 3, 5, 8, ...?
Resposta: 13. Cada termo é a soma dos dois anteriores: 5 + 8 = 13. Essa é a sequência de Fibonacci.

**9.** Uma loja aumentou em 20% o preço de um produto de R$ 100 e depois deu 20% de desconto. Qual é o preço final?
Resposta: R$ 96. 100 × 1,20 = 120 e 120 × 0,80 = 96. O desconto foi calculado sobre um valor maior.

## Próximos passos
Parabéns por chegar até aqui! Para fixar o conteúdo:
- refaça os exercícios em que errou, sem olhar a resposta;
- crie no Mente Afiada um quiz com estes temas e desafie colegas numa sala ao vivo;
- marque as aulas como concluídas: ao terminar todas, o seu certificado aparece na aba Certificados.`,
  },
];
