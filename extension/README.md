# Copiloto de Conversa (extensão do Mente Afiada)

Painel lateral para o WhatsApp Web. A extensão guarda as conversas por número, pede a resposta à IA escolhida (ChatGPT, Gemini ou Claude, usando a sua conta) e organiza os próximos contatos. Ela não faz parte do site e não é publicada pela Vercel.

## Instalar (Chrome ou Edge)

1. Abra `chrome://extensions` (no Edge, `edge://extensions`) e ligue o **Modo do desenvolvedor**.
2. Clique em **Carregar sem compactação** e escolha a pasta `extension/` do repositório.
3. Entre no WhatsApp Web e na IA escolhida, no mesmo navegador.
4. Clique no ícone da extensão para abrir o painel ao lado do WhatsApp.

Depois de atualizar os arquivos, clique em **Recarregar** na página de extensões e recarregue a aba do WhatsApp.

## Como funciona

- **Só contatos acompanhados.** A extensão lê, guarda e sincroniza apenas as conversas de escolas do catálogo e de contatos que você adicionar. Qualquer outra conversa aberta no WhatsApp Web, como as pessoais, é ignorada: nada é guardado, nada vai para o site e a IA não é acionada. Para incluir uma conversa, abra-a e clique em **Acompanhar este contato** na aba Conversa. Se o WhatsApp não mostrar o número, informe-o com DDD. Contatos adicionados começam com o auto-envio desligado. Na atualização para a 0.4.0, as conversas guardadas que não são do catálogo nem foram adicionadas são apagadas da extensão.
- **Conversa.** Mostra o contato aberto no WhatsApp. **Pedir resposta** abre a IA numa janela separada e cola o roteiro com o histórico. A resposta volta sozinha para o painel. Cada número ganha uma conversa própria na IA, retomada nas próximas mensagens só com as novidades.
- **Auto-envio.** A chave no topo liga o envio automático.
  - Quando o contato escreve, a extensão espera alguns segundos, pede a resposta à IA e envia em até 3 balões.
  - Antes de cada balão há uma pausa de leitura e digitação de 4 a 45 segundos, com contagem regressiva e botão **Cancelar**.
  - Se você já tiver digitado algo no campo, a extensão não envia, para não apagar o seu texto.
- **Limites do auto-envio.** Ele não envia nada quando:
  - a mensagem seria a primeira para o contato (a primeira é sempre enviada por você);
  - o horário está fora do configurado;
  - o limite por contato por hora ou o limite diário foi atingido;
  - o contato está pausado;
  - a IA marcou que a conversa precisa de você;
  - a pessoa pediu para parar. Nesse caso, a extensão também desliga o auto-envio do contato.
- **Próximos.** A ordem segue a prioridade: contatos que precisam de você, contatos que responderam, retornos vencidos (2 e 5 dias depois, sem resposta) e até N prospects novos por dia.
- **Contatos.** Funil por situação, busca e exportação em CSV. O catálogo vem do site.
- **Ajustes.** IA usada, roteiro, nome de quem acompanha a conversa, limites, horário e seletores. Corrija os seletores se o ChatGPT, o Gemini ou o Claude mudarem a página.

## Sincronização com o site

Em **Ajustes**, informe o endereço do site (`https://menteafiada.net`) e o token `OUTREACH_SYNC_TOKEN`. A cada 2 minutos, e logo depois de cada mudança, a extensão:

- envia ao site as conversas, a situação e os eventos de cada contato alterado;
- traz do site o catálogo de escolas, com as estrelas e os motivos da nota.

O catálogo é importado e acompanhado no **painel do proprietário > Divulgação**. Lá ficam a fila de próximos contatos (por estrelas), os contatos já feitos e a conversa completa de cada escola.

## Backup diário

Uma vez por dia, a extensão salva automaticamente um CSV com todos os contatos em `Downloads/MenteAfiada/contatos-AAAA-MM-DD.csv`, com situação, datas, número de mensagens e a última mensagem. Se o backup rodar de novo no mesmo dia, o arquivo é substituído. Em **Ajustes** é possível desligar o backup ou salvar uma cópia na hora. Se o navegador estiver configurado para perguntar onde salvar cada download, ele vai perguntar também nesse caso.

## Dados e cuidados

- **Onde ficam os dados:** neste navegador (`chrome.storage.local`) e, com a sincronização ligada, no banco do site, visível só para o proprietário.
- **IA externa:** o texto das conversas é enviado à IA escolhida. Converse com contatos institucionais e respeite na hora quem pedir para parar.
- **Risco no WhatsApp:** a automação no WhatsApp Web não é um recurso oficial do WhatsApp, e o envio automático aumenta o risco de restrição do número. Mantenha limites baixos.
- **Deixe a janela da IA visível:** em abas escondidas, a página pode atrasar a resposta.

## Testes

- `node --experimental-vm-modules --test tests/unit/`: inclui as regras de `lib/core.js`.
- O teste de tela usa páginas simuladas do WhatsApp e da IA, servidas localmente. Nenhum serviço real é contatado.
