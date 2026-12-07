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

### Próximos lotes

- Equilibrar as regiões: priorizar Norte, Nordeste e Centro-Oeste.
- Incluir escolas técnicas, preparatórios e escolas de educação básica com ensino híbrido.
- Buscar ativamente candidatos a 5★.
- Registrar cada novo lote nesta seção (data, quantidade, distribuição e sites), sem telefones.
