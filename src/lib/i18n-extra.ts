const pt = {
  "x.googleSetup": "O login com Google ainda não foi ativado no servidor.", "x.prov": "Provento", "x.desc": "Desconto", "x.mover": "Mover para tópico",
  "x.perfMes": "Resultado do mês", "x.fechar": "Fechar", "x.semInfo": "Responda às perguntas para ter sua meta diária.", "x.erroPerfil": "Não foi possível salvar o perfil. Verifique se a atualização do banco foi executada.",
  "x.pergunta": "Pagamento avulso",
};
type XKey = keyof typeof pt;
const en: Record<XKey, string> = {
  "x.googleSetup": "Google sign-in is not enabled on the server yet.", "x.prov": "Income", "x.desc": "Expense", "x.mover": "Move to topic",
  "x.perfMes": "Month result", "x.fechar": "Close", "x.semInfo": "Answer the questions to get your daily goal.", "x.erroPerfil": "Could not save your profile. Check that the database update was run.",
  "x.pergunta": "One-off payment",
};
const es: Record<XKey, string> = {
  "x.googleSetup": "El inicio con Google aún no está activado en el servidor.", "x.prov": "Ingreso", "x.desc": "Descuento", "x.mover": "Mover a tema",
  "x.perfMes": "Resultado del mes", "x.fechar": "Cerrar", "x.semInfo": "Responde las preguntas para obtener tu meta diaria.", "x.erroPerfil": "No se pudo guardar el perfil. Verifica que se ejecutó la actualización de la base.",
  "x.pergunta": "Pago suelto",
};
export const extra = { pt, en, es };
export type { XKey };
