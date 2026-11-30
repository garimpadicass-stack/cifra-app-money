# Cifra App — nova versão completa

## Ponto importante antes de começar
O app usa o seu banco de dados próprio (conectado direto, fora do Lovable Cloud). Por isso:
- **Mudanças no banco:** vou escrever um arquivo de migração único (só acrescenta tabelas e colunas, nunca apaga nem altera dados). Você cola e executa no painel SQL do seu banco. Sem isso, as telas novas não salvam.
- **Login com Google:** precisa ser ligado no painel de autenticação do seu banco (provedor Google com Client ID/Secret do Google Cloud). Vou deixar o botão pronto e o passo a passo.

## 1. Cadastro e login
- Cadastro ganha: data de nascimento (bloqueia menores de 18 com mensagem clara, conferido no app e no banco) e "Como você quer ser chamado?".
- Botão "Continuar com Google" no padrão visual do Google.
- Quem entrar pelo Google sem apelido/nascimento vê uma tela curta para completar.
- O apelido substitui o e-mail em todo o app.

## 2. Menu e navegação
- Barra inferior reta: Hoje, Calendário, [bolinha $ central], Avulsos, Compromissos, Reservas (as cinco abas mais a bolinha). A bolinha mostra "Em breve".
- Indicador de seleção desliza suavemente entre as abas.
- Ícone de três barrinhas no canto superior direito abre: Perfil (apelido, nascimento), Escolha seu idioma (🇧🇷 🇺🇸 🇪🇸), Tema escuro, Sair.
- Tela Entradas sai do menu; proventos passam a ser lançados no Calendário.
- Idiomas pt-BR, inglês e espanhol traduzindo tudo (textos, botões, categorias sugeridas, mensagens); escolha salva no perfil. Data e número seguem o idioma; moeda continua R$.

## 3 e 4. Tela Hoje
- Topo: "Olá, Eli, bom dia/boa tarde/boa noite", data e saldo atual (entradas até hoje − parcelas pagas − avulsos − gastos diários).
- Subtela de proventos e descontos do dia, só se existirem.
- Registro de gasto diário com categoria; chips de categorias com lápis para remover, criar e misturar.
- Primeira vez: perguntas rápidas de gastos mensais (mercado, lazer, transporte, comida na rua, outros) → "de acordo com o que você informou, seu gasto diário é de aproximadamente R$ X".
- Meta diária = (soma informada − compromissos fixos do mês) ÷ dias do mês. Barra "gasto hoje vs. meta", que fica vermelha ao estourar (com texto, não só cor).

## 5. Avulsos
- Lista e cadastro de pagamentos avulsos com valor, data, categoria e descrição; editar e excluir.

## 6. Compromissos
- Tópicos criados pelo usuário (ex.: "Raimundo Sogro", "Apartamento"), com compromissos dentro.
- Lista de tópicos: valor a pagar no mês e aviso de parcela atrasada.
- Dentro do tópico: cada compromisso com dia de vencimento, parcelas e situação; a tela atual de detalhe (pagar, comprovante, editar, encerrar) continua.
- Compromissos existentes vão para o tópico "Geral"; dá para mover entre tópicos.

## 7. Calendário (duas visões)
**Calendário**
- Mês inteiro cabendo na tela, sem rolar; arrastar para o lado troca o mês (sem zoom nesta rodada).
- Cada dia: cores — verde entradas, amarelo/laranja gastos chegando, vermelho atrasado ou dia mais pesado — sempre com sinal + / −, e a meta diária.
- Filtro no canto: Proventos, Descontos, Diário — destaca só aquele tipo com valores e nomes, e botão de lançar novo.
- Tocar no dia abre o detalhe com proventos e descontos e permite lançar provento ou desconto (aparece na hora).

**Projeções**
- Simulador: valor, data da 1ª parcela, nº de parcelas — só em memória, nada gravado. Mostra os próximos meses (positivo/vermelho) e o % da renda comprometida.
- Performance do mês: tudo que entrou − tudo que saiu, positiva ou negativa.
- Botão "Resumo do mês" tipo extrato: proventos recebidos, compromissos pagos, gastos diários por categoria.

## 8. Reservas
- Criar quantas quiser: nome, meta, valor guardado (adicionar/retirar).
- Sugestão mensal = parte das entradas mensais médias, dividida pelo que falta da meta; campo editável para guardar mais.

## Detalhes técnicos
- Migração SQL (aditiva, com GRANT + RLS por `auth.uid()`):
  - `perfis` (user_id PK, apelido, data_nascimento, idioma, meta_respostas jsonb, meta_diaria) + trigger que exige 18+.
  - `topicos` (id, user_id, nome); `compromissos.topico_id` nullable + inserção de "Geral" por usuário e update dos existentes.
  - `categorias` (id, user_id, nome, chave_sugerida) — sugestões traduzidas por chave.
  - `gastos_diarios` e `avulsos` (valor, data, categoria_id, descricao).
  - `reservas` (nome, meta, guardado, sugestao_mensal nullable).
  - `entradas` atual continua sendo a tabela de proventos; "descontos" do calendário = parcelas + avulsos + gastos diários.
- i18n: dicionário próprio pt/en/es com hook `useT()`; `Intl` com o locale escolhido e moeda BRL.
- Rotas: `/`, `/calendario`, `/avulsos`, `/compromissos` (tópicos), `/compromissos/topico/$id`, `/compromissos/$id` (mantido), `/reservas`, `/perfil`; `/entradas` e `/conta` redirecionam.
- Google: `supabase.auth.signInWithOAuth({ provider: "google" })` no cliente atual.
- Testes novos: idade mínima 18, cálculo da meta diária, performance do mês, simulador e sugestão de reserva.

## Fora desta rodada
- Assistente de IA (só a bolinha visual). Zoom com dois dedos.
