# Volta por etapas (Paris-Nice) — desenho

Data: 2026-12-26. Estado: **à espera de aprovação**.

## Intenção
O jogo só tem clássicas de um dia. O utilizador quer uma **volta por etapas** (Paris-Nice) para ter uma prova com várias jornadas, uma classificação geral por tempo e gestão do esforço de um dia para o outro. Primeira volta do jogo; a estrutura deve permitir juntar outras mais tarde, mas não as construímos agora.

## Objetivos / não objetivos
- Objetivo: jogar Paris-Nice (8 etapas) etapa a etapa, com ordens como nas clássicas, e ter **classificação geral (geral)** por tempo acumulado.
- Objetivo: os mesmos 7 ciclistas correm a volta toda; fadiga, forma e moral passam de uma etapa para a seguinte (1 dia de recuperação).
- Objetivo: opção de **simular** uma etapa ou **a volta toda** com as ordens por omissão.
- Não objetivo: camisolas (pontos, montanha, juventude), bónus de tempo, sprints intermédios, fugas com prémios de montanha, abandono por doença, Grandes Voltas, outras voltas.
- Anti-objetivo: partir o que já existe. As 21 clássicas, o motor e as gravações das clássicas comportam-se como hoje.

## Abordagem escolhida (pelo utilizador)
Uma **prova com 8 etapas lá dentro** (no calendário continua a ser uma prova; 22 em vez de 21). Rejeitadas: uma entrada de calendário por etapa (8 convocatórias, época a 29 jogos) e só as etapas decisivas (perde o ritmo de uma volta).

## Dados (Paris-Nice 2026, edição masculina, 8–15 de março)
Distâncias (Cyclingnews, Domestique): 1 Achères–Carrières-sous-Poissy 171,2 km; 2 Épône–Montargis 187; 3 contrarrelógio por equipas Cosne-Cours-sur-Loire–Pouilly-sur-Loire 23,5; 4 Bourges–Uchon 195; 5 Cormoranche-sur-Saône–Colombier-le-Vieux 205,4 (uma fonte diz 206,3); 6 Barbentane–Apt 179,3; 7 Nice–Auron 138,7; 8 Nice–Nice 145 (uma fonte diz 143).
- As subidas de cada etapa vêm das mesmas fontes e de Cyclingstage; onde não houver dado oficial marca-se `estimate: true` e entra em `estimatedFields`, como nas clássicas. Nada se inventa: o que faltar fica registado no documento de fontes.
- 2027: 7–14 de março, mas o percurso de 2027 **ainda não está publicado**. Nas épocas seguintes repete-se o percurso de 2026 com as datas de 2027 (e dia da semana mantido de 2028 em diante). Ficha de fontes própria, como `2026-12-26-percursos-2026-fontes.md`.

## Modelo de jogo
- **Calendário:** entrada `{ courseId: 'paris-nice', kind: 'stages', date, done, result, stages: [{ courseId, date, done, result }] }`. `date` é o dia da 1.ª etapa; as etapas são em dias seguidos. As entradas de um dia ficam como estão (sem `kind`).
- **Etapa:** corre no motor atual (`createRace` com o percurso da etapa e os 7 ciclistas por equipa, com papéis). O resultado de cada etapa guarda posições e tempos como hoje.
- **Geral:** soma dos tempos das etapas por ciclista; ordem por tempo total (desempate: melhor posição na última etapa, depois id). Um ciclista que não termine (lesão) sai da geral e das etapas seguintes; a equipa corre com os restantes.
- **Convocatória:** escolhida uma vez, antes da etapa 1; fica fixa até ao fim (lesionado sai; ninguém entra).
- **Condição:** entre etapas aplica-se `restDays(…, 1)` e o desgaste de cada etapa passa a fadiga (`afterRace` por etapa), tal como entre provas. Lesões da etapa aplicam-se no fim dessa etapa.
- **Contrarrelógio por equipas (etapa 3), regra de jogo minha:** corre-se como etapa em que cada equipa vai ao esforço de equipa escolhido (poupar / normal / máximo, sem ordens individuais); a equipa recebe o tempo do **4.º** ciclista a cortar a meta, igual para todos os que a acabam. O número 4 é uma estimativa de jogo, a confirmar na regra oficial.
- **Pontos e objetivos:** a volta conta como **uma prova** para vitórias, pódios e top 5 dos objetivos (pelo resultado da geral), e passa a haver 22 provas ("de 22"). Pontos da classificação de equipas/ciclistas: geral com a tabela atual (25-20-16…); cada etapa dá aos 3 primeiros 8-5-3 (valores de jogo, a calibrar).
- **Prémios:** geral `prizeFor(posição)` ×2 (uma volta de 8 dias vale mais do que um dia); etapas `prizeFor(posição)` ×0,25 aos 10 primeiros. Valores de jogo, a calibrar em `tests/balance*`.
- **Gravação:** versão 8 (as antigas não carregam, como nas versões anteriores).

## Ecrãs
- Resumo da prova: lista das 8 etapas (km, tipo, subidas) e o aviso do contrarrelógio; "Ver equipas e corredores" mantém-se.
- Painel e Calendário: mostram "Paris-Nice · etapa 3 de 8" e a geral parcial (top 5 e o teu melhor).
- Depois de cada etapa: resultado da etapa e geral (diferenças de tempo ao líder), com "Próxima etapa".
- Etapa no motor: mesmo ecrã de corrida; o título indica a etapa. "Simular" etapa e "Simular a volta" no resumo e no resultado.
- Fim: resultado final com a geral, pódio e prémios.

## O que fica para o construtor
Fórmulas de calibração (pesos 8-5-3, ×2, ×0,25), forma exata do desempate, textos dos momentos-chave de cada etapa, estilo dos ecrãs novos (segue o resto da app).

## Riscos
- Dados: sem a lista oficial de subidas por etapa, algumas etapas ficam com percurso estimado; o documento de fontes diz quais.
- Equilíbrio: a geral por tempo exige que as diferenças entre ciclistas sejam plausíveis (hoje a corrida de um dia já produz tempos por grupos); `tests/balance` ganha um teste de uma volta completa.
- A UAE já ganha ~70 % das provas; numa volta o favorito tende a ganhar mais vezes. Medir.
