# Catálogo de divulgação: como pesquisar escolas

Este guia descreve como montar os lotes de escolas que entram no painel **📣 Divulgação** (painel do proprietário) e na extensão Copiloto de Conversa. Serve para qualquer agente (Codex ou Claude Code) ou pessoa que continue a pesquisa.

## Objetivo

Encontrar instituições de ensino com oferta EAD ou híbrida em todo o Brasil que tenham potencial de assinar o Mente Afiada (quizzes, salas ao vivo, Arena, nuvem de palavras, cursos). Cada escola entra com um **WhatsApp institucional publicado no site oficial**, porque o primeiro contato é feito pelo WhatsApp Web.

## Regras

- Só use fontes públicas: o site oficial da instituição, de preferência. Redes sociais oficiais e vagas de emprego servem apenas como sinal para as estrelas, nunca como fonte do telefone.
- O telefone precisa vir de um link `wa.me/…` ou `api.whatsapp.com/send?phone=…`, ou de um texto que o próprio site identifique como WhatsApp. Telefone fixo sem indicação de WhatsApp não entra.
- Não preencha cidade, nome de contato ou e-mail por dedução. Na dúvida, deixe em branco.
- Não cadastre pessoas físicas nem números pessoais de professores. Use apenas os canais institucionais (comercial, parcerias, atendimento, secretaria).
- Instituições públicas (federais, estaduais, municipais) ficam de fora.
- Não envie mensagens, não preencha formulários e não crie contas durante a pesquisa.
- **O CSV contém dados de terceiros e fica fora do Git**, em pasta temporária ou do usuário. A importação em produção é feita pelo dono no painel, ou por um agente com autorização explícita.

## Régua de estrelas (aprovada pelo usuário)

| Estrelas | Critério |
|---|---|
| 5★ | EAD ou híbrido que **declara usar** Kahoot, Mentimeter, Wayground (antigo Quizizz), Socrative, Plickers, Nearpod ou ferramenta parecida; porte pequeno ou médio; WhatsApp comercial ativo |
| 4★ | EAD com portal ou AVA próprio **e** sinais de metodologias ativas, gamificação ou aulas ao vivo |
| 3★ | EAD com WhatsApp, sem outros sinais |
| 2★ | Grande grupo educacional (Ânima, Cogna, Yduqs, Cruzeiro do Sul, Vitru, Ser etc.) ou central genérica (0800, call center) |
| 1★ | Pouca aderência (por exemplo, oferta EAD mínima ou foco fora do nosso público) |

Para chegar a 5★, procure a declaração da ferramenta em mais de um lugar: páginas de metodologia, blog, notícias da instituição, Instagram ou LinkedIn oficial, editais e vagas ("experiência com Kahoot"). Registre o endereço da página em `rating_reasons` ou `notes`.

## Formato do CSV

Separador `;`, codificação UTF-8, com cabeçalho. As colunas aceitas são as de `OUTREACH_CSV_FIELDS` em [src/lib/outreachCsv.js](../src/lib/outreachCsv.js). Para o catálogo, use:

```
phone;org;name;segment;city;uf;site;source_url;stars;rating_reasons;tools;has_portal;notes
```

- `phone`: só dígitos, com 55 e DDD (12 a 15 dígitos). Exemplo: `5544999990000`.
- `org`: nome da instituição (mínimo de 2 caracteres).
- `segment`: `faculdade EAD`, `pós-graduação EAD`, `técnico EAD`, `preparatório online` ou `escola básica EAD/híbrida`.
- `uf`: sigla com 2 letras.
- `source_url`: a página onde o WhatsApp foi encontrado.
- `stars`: de 1 a 5.
- `rating_reasons` e `tools`: listas separadas por ` | ` (por exemplo, `kahoot | mentimeter`).
- `has_portal`: `sim` ou `nao`.
- `notes`: setor do número e telefones alternativos.

Antes de entregar, valide o arquivo com as mesmas regras do painel:

```bash
node --input-type=module -e '
import fs from "node:fs";
import { cleanProspectRow } from "./src/lib/outreach.js";
import { parseCsv } from "./src/lib/outreachCsv.js";
const ok = parseCsv(fs.readFileSync(process.argv[1], "utf8")).map(cleanProspectRow).filter(Boolean);
console.log("válidas", ok.length, "telefones únicos", new Set(ok.map((r) => r.phone)).size);
' CAMINHO_DO_CSV
```

## Método que funcionou

1. Monte uma lista de domínios candidatos (faculdades e centros universitários privados com EAD, escolas técnicas, preparatórios, pós-graduação online).
2. Baixe a página inicial de cada domínio e extraia os links de WhatsApp e as palavras-chave (kahoot, mentimeter, quizizz, wayground, gamificação, metodologias ativas, aulas ao vivo, moodle, AVA, portal do aluno). Se a página inicial não tiver WhatsApp, tente `/contato`, `/fale-conosco` ou a página de EAD.
3. Descarte quem não publica WhatsApp, bloqueia o acesso ou é instituição pública.
4. Confira manualmente as escolas com sinais de 4★ e 5★ e busque as ferramentas em outras páginas da instituição.
5. Evite duplicar escolas já catalogadas (lista abaixo). O painel também ignora telefones repetidos, mas a mesma escola pode ter mais de um número.

## Lotes

### Lote 1 — 07/12/2026 (Claude Code), 50 escolas, importado em produção (50 inseridos, 50 eventos `import`)

Distribuição: 3 com 4★, 41 com 3★, 6 com 2★ e nenhuma com 5★. Estados: PR 12, SP 11, SC 10, CE 3, RS 3, GO 2, MG 2, e 1 em ES, MT, MA, DF, PE, PB e RO.

Sites já catalogados: institutoibe.com.br, unifebe.edu.br, unidavi.edu.br, unifahe.edu.br, institutomonitor.com.br, faculdadefutura.com.br, domalberto.edu.br, faveni.edu.br, faculdadeiguacu.edu.br, unifil.br, unimes.br, unicv.edu.br, unifamma.edu.br, ipog.edu.br, claretiano.edu.br, faculdadeeficaz.edu.br, fdr.org.br, unifacear.edu.br, unifatecie.edu.br, facsul.edu.br, fasipe.com.br, faculdadedombosco.edu.br, cedaspy.com.br, unisulma.edu.br, direcaoconcursos.com.br, unifeob.edu.br, unifacol.edu.br, uniateneu.edu.br, unifametro.edu.br, unifacisa.edu.br, uniarp.edu.br, uniavan.edu.br, unoesc.edu.br, unifacvest.edu.br, unibrasil.com.br, unifasc.edu.br, fatesa.edu.br, unisep.edu.br, uceff.edu.br, fag.edu.br, unijales.edu.br, univates.br, unifunec.edu.br, unifecaf.com.br, uniamerica.br, faculdadeprominas.com.br, unisociesc.com.br, uniasselvi.com.br, unisul.br, unifaema.edu.br.

Descartados por não publicarem WhatsApp ou por bloquearem o acesso: faculdadeunica.com.br, facuminas.edu.br, unyleya.edu.br, famart.edu.br, ucdb.br, unopar.com.br, unicesumar.edu.br, fael.edu.br, unifacs.br (só 0800).

Candidatos encontrados e ainda não incluídos: unifsa.com.br (Teresina/PI), faculdadeuninorte.com.br (PA), unifacema.edu.br (MA), unirb.edu.br (BA).

### Lote 2 — 50 instituições

Distribuição: 1 com 5★, 11 com 4★, 35 com 3★ e 3 com 2★. Regiões: Nordeste 19, Centro-Oeste 18, Norte 8 e Sudeste 2. Sem UF informada: 3.

UFs: AC 1, AL 1, AM 1, BA 3, CE 3, DF 3, GO 9, MA 4, MS 3, MT 3, PA 3, PB 1, PE 4, PI 1, RN 2, RO 1, SP 2 e TO 2.

Sites já catalogados: unichristus.edu.br, unifor.br, ucb.catolica.edu.br, faculdadesensu.edu.br, unievangelica.edu.br, undb.edu.br, laboro.edu.br, unifacema.edu.br, faculdadeunibras.com.br, everestconcursos.com, asces-unita.edu.br, inetepcursos.com.br, colegiotecnicouniversal.com.br, cpet.com.br, uninorteac.edu.br, cesmac.edu.br, unijorge.edu.br, unirios.edu.br, ucsal.br, uninta.edu.br, iesb.br, uniprojecao.edu.br, colegiovitoria.net, escolamontecarlo.com.br, facunicamps.edu.br, cetegeducacao.com.br, unialfa.com.br, uniaraguaia.edu.br, unigoias.com.br, florence.edu.br, insted.edu.br, novoeste.edu.br, faculdadeprime.com.br, famaeducacional.edu.br, univagead.com.br, colegiosolucoes.com.br, escolatecnicadelta.com.br, niveltecnico.com.br, faculdadeide.edu.br, portal.unicap.br, unifsa.com.br, unirn.edu.br, fsantoantonio.edu.br, colegiomajorepaula.com.br, institutotecnicopaulista.com.br, fasuleducacional.edu.br, vocenacatolica.com.br, grancursosonline.com.br, uninorte.com.br, unp.br.

### Lote 3 — 50 instituições

Distribuição: 8 com 4★, 35 com 3★ e 7 com 2★. Regiões: Centro-Oeste 10, Sudeste 10, Nordeste 9, Norte 7 e Sul 1. Sem UF informada: 13.

UFs: AM 2, AP 1, BA 1, CE 2, DF 4, ES 1, GO 4, MA 1, MG 1, MS 1, MT 1, PA 2, PE 3, PR 1, RJ 2, RN 1, RO 1, RR 1, SE 1 e SP 6.

Sites já catalogados: esmac.edu.br, ceap.br, vilhena.fimca.com.br, ceterr.com.br, literatus.edu.br, poseadniltonlins.com.br, vest.unama.br, unit.br, udf.edu.br, uniderp.com.br, extranet.ceuma.br, unigrande.edu.br, esuda.edu.br, metropolitana.edu.br, colegiopolivalente.com.br, cefaep.com.br, integracursos.com, fegoiania.online, faculdadefocus.com.br, processus.edu.br, wrcursosonline.com.br, cbead.com.br, escolasequencial.com.br, univc.com.br, colegiosantaizildinha.com.br, metacursosrecife.com.br, ejatec.com.br, sejabrasilead.com.br, ceiinovar.com.br, arctempos.com.br, maranathaedu.com.br, detonline.com.br, cursosprepare.com, cursinhodapoli.com.br, preparatorio.rgbconcursos.com.br, preparatorioagora.com, mqr.com.br, ceisc.com.br, cenbrap.edu.br, fecap.br, fipecafi.org, saoluis.br, fbb.br, unifacex.com.br, unisuam.edu.br, univassouras.edu.br, unieducar.org.br, unifan.edu.br, icec.edu.br, finom.edu.br.

### Lote 4 — 10 instituições

Distribuição: 6 com 4★ e 4 com 3★. Regiões: Centro-Oeste 3, Sudeste 3, Nordeste 2, Norte 1 e Sul 1.

UFs: AM 1, BA 1, MA 1, MT 3, RJ 1, RS 1 e SP 2.

Sites já catalogados: bpetecnologia.com.br, unec.com.br, fatodigital.com.br, edufor.com.br, unifacemp.edu.br, faculdadeajes.edu.br, santamarcelina.edu.br, jazzvestibular.com.br, conceitovestibulares.com.br, castelobranco.br.

### Lote 5 — 10 instituições

Distribuição: 1 com 5★, 1 com 4★, 4 com 3★ e 4 com 2★. Regiões: Nordeste 4, Sul 3, Centro-Oeste 1, Norte 1 e Sudeste 1.

UFs: BA 1, GO 1, MG 1, PI 1, PR 3, RO 1 e SE 2.

Sites já catalogados: fcr.edu.br, faculdademalta.edu.br, portal.fanese.edu.br, unidesc.edu.br, estacio.br, focotecnicoead.com.br, federalonline.com.br, oportunna.com.br, ensin-e.edu.br, faculdaderhema.com.br.

### Cobertura e método dos lotes 2 a 5

Os quatro lotes foram validados e importados em produção em 09/12/2026, com 120 instituições. A distribuição foi de 34 no Nordeste, 32 no Centro-Oeste, 17 no Norte, 16 no Sudeste e 5 no Sul, com 16 registros sem UF informada.

Os lotes 1 a 5 documentam 170 registros e cobrem as 27 UFs. São 40 no Nordeste, 36 no Centro-Oeste, 30 no Sudeste, 30 no Sul e 18 no Norte, além dos 16 sem UF. O catálogo de produção foi informado com 171 registros após a importação. O registro adicional fica fora desta distribuição, pois sua origem e UF não aparecem nas fontes usadas para este guia.

- Os domínios e as UFs vieram dos CSVs validados. Foram preservados os subdomínios usados como sites institucionais, e os campos de UF vazios ficaram sem classificação regional.
- O recorte incluiu 65 faculdades EAD, 14 instituições de pós-graduação EAD, 15 de ensino técnico EAD, 15 preparatórios online e 11 escolas básicas EAD ou híbridas. Em 82 registros, o CSV indica portal do aluno ou AVA.
- Os dois registros com 5★ foram `unichristus.edu.br` e `fcr.edu.br`. Ambos têm Kahoot registrado no CSV como evidência para a classificação.

### Próximos lotes

- Equilibrar as regiões: priorizar Norte, Nordeste e Centro-Oeste.
- Incluir escolas técnicas, preparatórios e escolas de educação básica com ensino híbrido.
- Buscar ativamente candidatos a 5★.
- Registrar cada novo lote nesta seção (data, quantidade, distribuição e sites), sem telefones.
