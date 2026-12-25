# Época, calendário e gravação — desenho (passo 1 da fase 2)

Data: 2026-12-25. Aprovado pelo utilizador na conversa. Idioma: português de Portugal.
Continua o desenho geral em `docs/2026-12-23-gestao-ciclismo-design.md`.

## Intenção e porquê
Hoje existe uma única corrida solta. Falta o ciclo "corrida, resultado, próxima corrida", que é o que faz do projeto um jogo de gestão. Este passo dá o esqueleto de uma época jogável do princípio ao fim, para se sentir o ciclo antes de acrescentar treino, dinheiro e mercado.

## Objetivos
- Uma época com **8 clássicas com percursos réplica de 2026**, jogadas em sequência.
- Painel da equipa, corrida, ecrã de resultado, classificações (equipas e individual).
- Fadiga que transita de corrida para corrida (versão mínima), para o calendário ter peso.
- Gravação automática no fim de cada corrida; "Continuar" e "Novo jogo".
- Fim de época com classificação final e "Nova época".

## Não-objetivos (ficam para passos seguintes)
- Escolher 7 de um plantel de ~20, treino, lesões (passo 2).
- Finanças, patrocinadores, despedimento (passo 3). Mercado (passo 4).
- Evolução e envelhecimento dos ciclistas. Exportar/importar ficheiro de gravação.
- Equipas e ciclistas reais (passo 5). APK (passo 6).
- Traçados GPS ou mapas geográficos.

## Anti-objetivos
- Percursos "inspirados" que não se parecem com a prova real.
- Perder o progresso por fechar a app a meio da época.
- Resultados da época que o jogador não consegue explicar.

## Restrições
- **React Native + Expo**: todos os ecrãs são componentes React. A lógica do jogo (`src/game.js` e módulos novos em `src/`) é JavaScript sem imports de React/Expo, para correr em Node e ser testada.
- Estado do jogo = **um único objeto JSON** serializável. Gravação em AsyncStorage (`@react-native-async-storage/async-storage`, instalado com `npx expo install`).
- Navegação por troca de ecrã num estado da app, sem biblioteca de navegação.
- Motor de corrida existente (`engine.js`, `ai.js`, `session.js`) mantém-se; mudanças só onde os novos percursos o exigem.
- Node v26 em `~/.local/share/node` (não está no PATH). Git/commits só quando o utilizador pedir.

## Abordagens consideradas
- **A (escolhida): módulo `src/game.js` com um objeto JSON** (época, calendário, resultados, pontos, estados dos ciclistas). Testável em Node; gravar é escrever o objeto.
- **B: guardar cada entidade à parte.** Rejeitada: complicação sem ganho com tão poucos dados.

## Percursos réplica de 2026
- Cada percurso é uma sequência de troços `{type, km, gradient}` (formato atual de `buildCourse`), com a **distância total, a ordem e a posição das subidas, dos sectores de pavé/terra e da meta reais**. Troços de ligação (plano/ondulado) são aproximados e assim marcados.
- Cada percurso guarda `source` (URLs) e `estimate: true` onde há aproximação. Quando as fontes divergem, confirma-se no site oficial e anota-se a escolha.
- Provas: Strade Bianche (~201 km), Milano-Sanremo (298), Flandres (~271), Paris-Roubaix (258,3), Amstel Gold, Flèche Wallonne, Liège-Bastogne-Liège (259,5), Il Lombardia. Dados já recolhidos: Strade Bianche, Milano-Sanremo, Flandres, Roubaix, Liège (resumo no fim). Amstel, Flèche e Lombardia ainda por pesquisar.
- O motor precisa de conhecer tipos de troço que hoje existem (`plano, colinas, pavé, subida, descida, final`); **terra (gravel)** passa a ser tratada como `pavé` com custo próprio só se for preciso para o equilíbrio (decisão do construtor, a registar).
- `keyMoments`: além de "faltam 30 km" e subida a ≥ 6 %, acrescentar pausa antes de **climbs decisivos sem 6 %** (Cipressa/Poggio em Sanremo; Kwaremont/Paterberg em Flandres; Redoute/Roche-aux-Faucons em Liège) — regra por percurso (campo opcional `moments` no percurso), por omissão a regra atual.

## Modelo do jogo (guia, a concretizar no plano)
- `game = { version, season, seed, playerTeamId, calendar:[{courseId, done, result?}], standings:{teams, riders}, riders (com forma/fadiga/moral), teams }`.
- `startGame(seed)`, `startSeason(game)`, `nextRace(game)`, `finishRace(game, raceState)` (regista resultado, pontos, fadiga), `newSeason(game)`.
- **Pontos por corrida:** tabela fixa (1.º a 10.º), igual para todas as provas na versão 1. Classificação de equipas = soma dos pontos dos seus ciclistas.
- **Fadiga entre provas:** `fadiga += k * (energia gasta)`; recuperação fixa por intervalo entre provas. Aplica-se a todos os ciclistas das 10 equipas, não só aos meus. Constantes a calibrar por teste.
- **Gravação:** `saveGame/loadGame` em `src/ui/storage.js` (única camada com AsyncStorage); versão no JSON para migração futura; gravação falhada não rebenta a app.

## Ecrãs
- **Início:** Continuar / Novo jogo.
- **Painel:** próxima prova (nome, distância, perfil), classificações, botão "Jogar corrida".
- **Corrida:** o `RaceScreen` atual, ligado à prova do calendário.
- **Resultado:** top 10, pontos, os meus ciclistas, tempo do vencedor; botão para voltar ao painel.
- **Fim de época:** classificação final; "Nova época".

## Deixado ao construtor
Estrutura exata dos ficheiros, tabela de pontos, constantes de fadiga, aparência, tratamento de terra, e a forma exata de reequilibrar o motor por prova (simulação de ~500 corridas por percurso: o favorito rank 1 deve ganhar mais que o rank 3 e o rank 8, sem corrida impossível de ganhar).

## Dados recolhidos (estimativas, a confirmar no site oficial)
- Milano-Sanremo: 298 km; Cipressa 5,6 km a 4,1 %; Poggio 3,7 km a ~4 %, cume a 5,6 km da meta.
- Flandres: ~271 km (fontes: 270–278); 16 subidas de pavé; Kwaremont 2,2 km a 4 %, última passagem a 16,7 km; Paterberg 360 m a 12,9 %, a 13,3 km.
- Paris-Roubaix: 258,3 km; 30 sectores, 54,8 km de pavé; Arenberg km ~163, Mons-en-Pévèle km ~209,7, Carrefour de l'Arbre km 241,2.
- Strade Bianche: 201 km; 14 sectores de terra (~64 km); final em Siena com rampa 12–16 %.
- Liège: 259,5 km; Redoute km 225,5 (1,6 km a 9,4 %, fontes divergem); Roche-aux-Faucons km 246,2 (1,3 km a 11 %).
