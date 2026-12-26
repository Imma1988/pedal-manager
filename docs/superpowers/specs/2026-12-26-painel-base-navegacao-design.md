# Painel como base e navegação por separadores — desenho

Data: 2026-12-26. Estado: **para aprovação** (nada implementado).

## Intenção e porquê

O jogador sente a app como uma sequência de formulários: para correr uma prova passa por cinco ecrãs
(Painel → Briefing → Convocatória → Corrida → Resultado → Painel), cada um com um botão "seguinte", e o painel serve só de ponto
de partida. Num gestor (Football Manager, Pro Cycling Manager) vive-se num sítio — o painel — onde se vê o estado da equipa e se
decide; a prova é um momento, não um corredor.

Objetivo: o painel passa a ser a **base do jogo**, com navegação sempre visível; preparar a prova e ver o resultado acontecem **dentro**
do painel; largar é um toque.

## Objetivos / não-objetivos

Objetivos
- Um painel vivo: próxima prova com convocatória já feita, atenção (lesões, fadiga, objetivos), último resultado, classificação.
- Navegação por separadores em baixo em vez do botão "Menu" que abre uma lista.
- Largar com a convocatória sugerida em **um toque**; mudar a convocatória e ver percurso/rivais são opcionais.
- O resultado deixa de ser um ecrã obrigatório entre a corrida e o painel.

Não-objetivos
- Não se mexe no motor, nos dados, nas regras, na corrida em si (ecrã de corrida, ordens, feed) nem nas gravações (`GAME_VERSION` fica 8).
- Não se redesenha a identidade visual (cores, tipografia): mantém-se.
- Fases fechadas continuam como estão: escolha de equipa, pré-época, ofertas, balanço da época (são momentos próprios, não o dia-a-dia).
- Anti-objetivo: trocar "seguinte, seguinte" por modais empilhados ou gavetas que escondem o que o jogador precisa de decidir.

## Desenho

### Navegação
Barra de 5 separadores, visível no painel e nos ecrãs de gestão: **Painel · Plantel · Calendário · Mercado · Finanças**.
- "Classificações" deixa de ter entrada própria no menu: abre-se a partir do cartão da classificação do painel ("Ver tudo ›") e do Calendário.
- O ecrã Menu desaparece. As ações de jogo ("Guardar uma cópia", "Jogos gravados", "Novo jogo") passam para um botão "Jogo" no cabeçalho do painel
  que abre um ecrã simples só com essas três ações ("Novo jogo" com aspeto de ação destrutiva e confirmação).
- A barra **esconde-se** no ecrã de corrida e nas fases fechadas (escolha de equipa, pré-época, ofertas, balanço da época, início).
- Android "voltar": de um separador volta ao Painel; do Painel volta ao início (como hoje); na corrida mantém a confirmação de abandono.
- Mercado fora da pré-época continua "só consulta", com o aviso atual.

### Painel (separador base)
Por ordem de cima para baixo:
1. Cabeçalho: nome da equipa, data, posição e pontos; botão "Jogo".
2. **Cartão da próxima prova** (o centro do ecrã): nome, data, km, dias, perfil, e (volta) "Etapa N de 8".
   - Linha de convocatória: "7/7 · líder Pogačar" com a sugestão já aplicada; botões **Largar** (principal), **Convocatória** (secundário) e **Percurso e rivais**.
   - Para etapas 2–8 de uma volta não há convocatória (está fixa): mostra o grupo que segue em prova e os que abandonaram.
   - "Simular" (prova ou etapa; "Simular a volta" nas voltas) fica como ação terciária dentro do cartão.
3. **Atenção**: só aparece com itens — lesionados, fadiga muito alta no líder escolhido, objetivos em risco, contratos a acabar. Cada item é tocável e leva ao ecrã certo.
4. **Último resultado**: cartão curto (prova, posição da equipa, melhor ciclista, prémio) com "Ver classificação completa ›". Fica até acabar a prova seguinte.
5. Objetivos do patrocinador em cartões com progresso (0 de 6 vitórias) em vez de texto corrido; orçamento e reserva numa linha.
6. Classificação das equipas (top 5 + a minha) com "Ver tudo ›".

### Preparar a prova sem sair do painel
- A convocatória é estado da app por prova (`lineupDraft`), inicializada com `initialSelection`, e muda ao tocar em "Convocatória".
- "Convocatória" abre o ecrã de convocatória atual (reaproveitado) e o botão de confirmar **volta ao painel**; já não leva a "Largar".
- "Percurso e rivais" abre o conteúdo do briefing atual (percurso, onde se decide, favoritos, equipas e corredores) como ecrã de consulta com "Voltar".
- A convocatória ganha uma legenda para as duas barras de cada ciclista (hoje sem explicação) e um rodapé mais compacto (confirmar em destaque, "Sugestão" como link).

### Depois da corrida
`finishRace`/`finishStage` e a gravação mantêm-se. Em vez de abrir `result`/`stageResult`, a app volta ao **Painel** com o cartão "Último resultado".
O detalhe (top 10, classificação geral, abandonos, nota do contrarrelógio por equipas) continua a existir como ecrã de consulta aberto desde o cartão.
Fim de época: quando já não há provas, o botão principal do cartão passa a "Ver balanço da época" (como hoje).

### Modelo (viewmodel)
- `dashboardModel` ganha: `prep` (resumo da convocatória: contagem, líder, válido), `attention[]`, `lastResult` (ou `null`).
- `lastResult` vem do estado do jogo (último item concluído do calendário), sem campos novos na gravação.
- Os modelos de briefing, convocatória e resultado são reaproveitados tal como estão.

## Abordagens consideradas
1. **Painel base + separadores + preparação dentro do painel (escolhida)**: resolve o "formulário" sem mexer no motor; reaproveita os modelos e quase todos os ecrãs.
2. Só um atalho "Largar com a sugestão" no painel: menos trabalho, mas o jogo continuava a ser um corredor para quem quer decidir.
3. Mudar o ritmo da época (semanas com várias tarefas): a mais ambiciosa, mexe na lógica do jogo; fica para uma fase futura, se o rumo se justificar.

## A cargo de quem constrói
Escolha de ícones dos separadores (vetoriais, família única); dimensões exatas; texto dos itens de "Atenção" (pt-PT, sem inventar números);
animações curtas respeitando "reduzir movimento".

## Verificação
- Testes de viewmodel: `prep`, `attention`, `lastResult` (clássica, etapa de volta, fim de época, equipa sem convocatória válida).
- Regressão: suite completa e exportação do bundle.
- Browser a 375 px: largar em 1 toque, mudar convocatória e voltar ao painel, resultado no painel, volta completa com 8 etapas, voltar do Android, separadores.
