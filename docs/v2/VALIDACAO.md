# Validação no celular — v2

> Roteiro por marco (docs/v2/PLAN.md). Precisa do app publicado na Netlify (deploy só quando o Thiago pedir) e de
> uma conta convidada no Supabase. O roteiro da v1 (`docs/VALIDACAO.md`) continua valendo para o fluxo de treino.

## V1 · Base

1. Abrir o endereço da Netlify no Chrome do Android: aparece a tela **Entrar** com o logo do Repz.
2. Entrar com o e-mail e a senha do convite. Errar a senha uma vez: aparece "E-mail ou senha incorretos."
3. O Início abre no visual do Prisma, no tema do celular (trocar o tema do sistema e conferir claro e escuro).
4. Barra inferior: Início · Corpo · **Treino** (botão lime no centro) · Dieta · Coach. Corpo, Dieta e Coach mostram
   "em breve".
5. Menu ☰: Histórico, Cardio, Plano de treino, Plano alimentar, Referências e Perfil abrem a tela certa.
6. Plano de treino → importar o PDF do plano (ou colar o texto), revisar e salvar.
7. Fazer um treino curto (2 exercícios, com descanso): registrar séries com RIR + Concluir, ver o resumo.
8. Fechar o app no meio do treino e abrir de novo: o treino continua de onde parou.
9. Modo avião, fechar e abrir o app: abre direto no Início, sem pedir login.
10. Perfil → Sair → Entrar de novo: o plano e o treino feitos continuam lá (os dados ainda ficam só no celular;
    a sincronização com o servidor é o marco V2).
11. Instalar na tela inicial (menu do Chrome → Instalar app) e repetir o passo 9 pelo app instalado.

## V6 · Dieta

1. Dieta (barra inferior) sem plano: aparece "Importar plano alimentar".
2. Importar o PDF do NutriDiet (o de dezembro/2026 em `dados-reais/dieta-dez2026/`): o checklist mostra
   "1 tipo de dia · 6 refeições · 26 itens" e "26 alimentos conferidos", sem avisos.
3. Revisar plano alimentar: cada item com o alimento da TACO; os totais do dia são 1.969 kcal · P 158 g · C 199 g ·
   G 60 g. Tocar em "Trocar" num item, buscar outro alimento e voltar ao original.
4. Salvar: a tela Dieta mostra o donut (1.969 kcal/dia), as notas e as 6 refeições com horário.
5. Tocar em "Arroz" no almoço: aparecem as trocas (cuscuz, batatas, mandioca) com gramas e o aviso de que não
   substituem o nutricionista. Tocar em "Ovo mexido": sem troca automática (esperado).
6. Planos e preferências: incluir "batata" em "Não como" e conferir que as trocas do arroz não mostram mais batata.
7. Em outro aparelho (ou depois de sair e entrar de novo), o plano e a lista "Não como" continuam lá.
8. Com o plano antigo de 4 tipos de dia: no dia de perna, a Dieta abre em "Perna + Bike"; os chips trocam o dia.
