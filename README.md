# Cifra App Money

Crie um aplicativo web mobile-first (PWA instalável no iPhone) chamado "Cifra App", um assistente financeiro pessoal em português do Brasil, para uso de uma única pessoa. Ele substitui uma planilha de dívidas. Todo o texto da interface deve estar em português do Brasil e os valores em reais (R$).

TELAS
1. Login: e-mail e senha com Supabase Auth, com botão de primeiro acesso para criar conta. Depois de logado, a sessão permanece.
2. Hoje (tela inicial): mostra a data de hoje por extenso (ex.: domingo, 29 de novembro), o total de entradas, saídas e saldo do dia, a lista de compromissos que vencem hoje e as entradas de hoje, e uma lista "Próximos 7 dias" com os vencimentos seguintes.
3. Calendário: visão mensal com marcação nos dias que têm vencimento (saída) ou recebimento (entrada). Ao tocar num dia, mostra a lista do que há nele.
4. Compromissos (dívidas): lista de todos os compromissos, cada um mostrando nome, para quem se paga, valor da parcela, data de início, data de término, quantas parcelas foram pagas e quantas faltam, total já pago e total que falta, com barra de progresso. Ao abrir um compromisso: detalhes, lista de todas as parcelas com situação (pendente, paga, atrasada), botão para marcar parcela como paga (com data do pagamento) e para anexar comprovante (foto ou PDF). Botão para criar, editar e encerrar compromissos. Ao criar um compromisso, as parcelas devem ser geradas automaticamente a partir da data de início, do dia de vencimento e do número total de parcelas.
5. Entradas: cadastro de entradas de dinheiro (descrição, valor, data de recebimento, se se repete todo mês).
6. Conta: botão de sair.
Navegação por barra inferior fixa com: Hoje, Calendário, Compromissos, Conta.

BANCO DE DADOS (usar o Supabase JÁ EXISTENTE, não criar outro)
URL do projeto: https://ycunzbbdzlwzympyrptn.supabase.co
Chave pública (publishable): sb_publishable_3_XFvJtrBE9rfy25czTmKQ_iZ4W27rB
Conecte o app a esse projeto Supabase existente. As tabelas já existem no schema public, todas com RLS ligado (cada usuário só acessa as próprias linhas por user_id = auth.uid(), e user_id tem valor padrão auth.uid()):
- compromissos: id, user_id, nome, destinatario, valor_parcela, total_parcelas, dia_vencimento, data_inicio, data_termino, observacoes, encerrado, criado_em
- parcelas: id, user_id, compromisso_id, numero, vencimento, valor, situacao (pendente, paga ou atrasada), data_pagamento, criado_em
- comprovantes: id, user_id, parcela_id, arquivo_path, nome_arquivo, enviado_em
- entradas: id, user_id, descricao, valor, data_recebimento, recorrente, criado_em
Storage: bucket privado "comprovantes". O caminho do arquivo deve começar com o id do usuário como pasta (ex.: {user_id}/{parcela_id}/{arquivo}), pois a política só permite acesso à pasta do próprio usuário. Mostrar o comprovante usando URL assinada.
Uma parcela pendente com vencimento anterior a hoje deve aparecer como atrasada.

IDENTIDADE VISUAL
Estilo minimalista, moderno e premium. Tema claro com verde escuro como identidade; também oferecer tema escuro em verde petróleo e grafite. Tipografia Inter ou Manrope. Cards com cantos arredondados, sombras suaves e ícones lineares.
Paleta: verde petróleo #102B26 (navegação, cabeçalhos, áreas principais), verde esmeralda #176B52 (ações e botões principais), verde menta #B9E4CE (fundos de indicadores positivos), fundo claro #F5F7F5, branco #FFFFFF (cards e formulários), grafite #26352F (textos e títulos), divisórias #E5EAE6.
Cores semânticas: verde #168653 para entradas e valores recebidos; vermelho #D94C4C para saídas, contas e pagamentos; amarelo #D99A28 para atenção (vencimento próximo, alertas); azul #548CCB para informações neutras.
Regras: entradas sempre em verde com sinal +; saídas sempre em vermelho com sinal −. Verde e vermelho indicam a direção do fluxo, não se é bom ou ruim. Nunca usar só a cor para passar informação: sempre junto de sinal, rótulo ou ícone. Manter contraste suficiente, inclusive no tema escuro. Verde petróleo e esmeralda são a identidade da marca e as cores semânticas não devem dominar a interface.

PWA
Configurar manifest e meta tags para o app ser adicionado à tela inicial do iPhone, com nome "Cifra" e ícone de cifrão branco estilizado sobre fundo verde escuro.

This project was built with [Lovable](https://lovable.dev).

**Live app**: https://cifra-app-money.lovable.app

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/03d6d3eb-db69-4aaa-8804-f4c3510bd153).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
