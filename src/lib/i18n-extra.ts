const pt = {
  "h.confirmar": "Confirmar", "h.confirmado": "Confirmado", "h.parcHoje": "Saídas de hoje", "h.pago": "Paga", "h.recebido": "Recebida", "h.entHoje": "Entradas de hoje", "h.parcMes": "Parcelas deste mês", "h.entMes": "Entradas previstas deste mês",
  "h.emerg": "Reserva de emergência", "h.invest": "Investimentos", "h.saldoInfo": "Sobe quando você confirma uma entrada e desce quando confirma uma saída.", "h.nadaMes": "Nada previsto.",
  "c.entradas": "Entradas", "c.saidas": "Saídas", "c.avulsos": "Avulsos", "c.comp": "Compromissos", "c.todos": "Todos", "c.totEnt": "Total de entradas do mês", "c.totSai": "Total de saídas do mês", "c.perf": "Performance",
  "x.googleSetup": "O login com Google ainda não foi ativado no servidor.", "x.prov": "Provento", "x.desc": "Desconto", "x.mover": "Mover para tópico",
  "x.perfMes": "Resultado do mês", "x.fechar": "Fechar", "x.semInfo": "Responda às perguntas para ter sua meta diária.", "x.erroPerfil": "Não foi possível salvar o perfil. Verifique se a atualização do banco foi executada.",
  "x.pergunta": "Pagamento avulso",
  "c.inv": "Investimentos", "cal.filtroRot": "Filtro", "cal.registrar": "Registrar", "cal.oQue": "O que você quer registrar?", "cal.repete": "Isso se repete?", "cal.unica": "Só esta vez", "cal.vezes": "Repete por", "cal.meses": "meses", "cal.semFim": "Todo mês, sem fim", "cal.semFimInfo": "Já deixa lançados os próximos 10 anos.", "cal.recebi": "Recebi", "cal.paguei": "Paguei", "cal.investi": "Investi", "cal.data": "Data", "cal.prevista": "Previsto para {d}", "cal.feito": "Confirmado em {d}", "cal.vezesInvalido": "Informe de 2 a 999 meses.", "cal.descricao": "Descrição", "h.investido": "Investido",
};
type XKey = keyof typeof pt;
const en: Record<XKey, string> = {
  "h.confirmar": "Confirm", "h.confirmado": "Confirmed", "h.parcHoje": "Today's outflows", "h.pago": "Paid", "h.recebido": "Received", "h.entHoje": "Today's income", "h.parcMes": "Installments this month", "h.entMes": "Expected income this month",
  "h.emerg": "Emergency fund", "h.invest": "Investments", "h.saldoInfo": "Goes up when you confirm income and down when you confirm a payment.", "h.nadaMes": "Nothing expected.",
  "c.entradas": "Income", "c.saidas": "Outflows", "c.avulsos": "One-off", "c.comp": "Bills", "c.todos": "All", "c.totEnt": "Total income this month", "c.totSai": "Total outflows this month", "c.perf": "Performance",
  "x.googleSetup": "Google sign-in is not enabled on the server yet.", "x.prov": "Income", "x.desc": "Expense", "x.mover": "Move to topic",
  "x.perfMes": "Month result", "x.fechar": "Close", "x.semInfo": "Answer the questions to get your daily goal.", "x.erroPerfil": "Could not save your profile. Check that the database update was run.",
  "x.pergunta": "One-off payment",
  "c.inv": "Investments", "cal.filtroRot": "Filter", "cal.registrar": "Add", "cal.oQue": "What do you want to add?", "cal.repete": "Does it repeat?", "cal.unica": "Just this once", "cal.vezes": "Repeats for", "cal.meses": "months", "cal.semFim": "Every month, no end", "cal.semFimInfo": "Adds the next 10 years.", "cal.recebi": "Received", "cal.paguei": "Paid", "cal.investi": "Invested", "cal.data": "Date", "cal.prevista": "Planned for {d}", "cal.feito": "Confirmed on {d}", "cal.vezesInvalido": "Enter 2 to 999 months.", "cal.descricao": "Description", "h.investido": "Invested",
};
const es: Record<XKey, string> = {
  "h.confirmar": "Confirmar", "h.confirmado": "Confirmado", "h.parcHoje": "Salidas de hoy", "h.pago": "Pagada", "h.recebido": "Recibido", "h.entHoje": "Ingresos de hoy", "h.parcMes": "Cuotas de este mes", "h.entMes": "Ingresos previstos este mes",
  "h.emerg": "Fondo de emergencia", "h.invest": "Inversiones", "h.saldoInfo": "Sube cuando confirmas un ingreso y baja cuando confirmas un pago.", "h.nadaMes": "Nada previsto.",
  "c.entradas": "Ingresos", "c.saidas": "Salidas", "c.avulsos": "Sueltos", "c.comp": "Compromisos", "c.todos": "Todos", "c.totEnt": "Total de ingresos del mes", "c.totSai": "Total de salidas del mes", "c.perf": "Rendimiento",
  "x.googleSetup": "El inicio con Google aún no está activado en el servidor.", "x.prov": "Ingreso", "x.desc": "Descuento", "x.mover": "Mover a tema",
  "x.perfMes": "Resultado del mes", "x.fechar": "Cerrar", "x.semInfo": "Responde las preguntas para obtener tu meta diaria.", "x.erroPerfil": "No se pudo guardar el perfil. Verifica que se ejecutó la actualización de la base.",
  "x.pergunta": "Pago suelto",
  "c.inv": "Inversiones", "cal.filtroRot": "Filtro", "cal.registrar": "Registrar", "cal.oQue": "¿Qué quieres registrar?", "cal.repete": "¿Se repite?", "cal.unica": "Solo esta vez", "cal.vezes": "Se repite por", "cal.meses": "meses", "cal.semFim": "Cada mes, sin fin", "cal.semFimInfo": "Deja registrados los próximos 10 años.", "cal.recebi": "Recibí", "cal.paguei": "Pagué", "cal.investi": "Invertí", "cal.data": "Fecha", "cal.prevista": "Previsto para {d}", "cal.feito": "Confirmado el {d}", "cal.vezesInvalido": "Indica de 2 a 999 meses.", "cal.descricao": "Descripción", "h.investido": "Invertido",
};
export const extra = { pt, en, es };
export type { XKey };
