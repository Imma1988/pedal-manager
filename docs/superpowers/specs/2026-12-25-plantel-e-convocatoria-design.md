# Plantel e convocatória (passo 2a) — desenho

## Intenção e porquê
Hoje cada equipa tem exatamente 7 ciclistas, todos correm todas as provas e os papéis são só etiquetas com atributos sorteados. Isso tirou sentido à gestão (rodar os cansados, escolher quem vai à Roubaix) e deixou gregários à frente do líder em Roubaix, Sanremo e Strade Bianche. Este passo dá a cada equipa um plantel de 20 com especialistas reais e deixa o jogador escolher 7 e o líder antes de cada prova. O treino e a evolução ficam no passo 2b.

## Equipas e ciclistas reais (decidido: "já podemos ter nomes reais?" → sim; "UAE")
- 10 equipas reais de 2026: UAE Team Emirates, Visma | Lease a Bike, Soudal Quick-Step, Lidl-Trek, INEOS Grenadiers, Alpecin-Premier Tech, Red Bull-BORA-hansgrohe, Decathlon AG2R La Mondiale, Movistar, EF Education-EasyPost. **O jogador gere a UAE Team Emirates** (a equipa fictícia "Aurora" deixa de existir).
- Ficheiro de dados com 20 corredores por equipa: nome, ano de nascimento, nacionalidade, especialidade e atributos. Nomes e idades vêm de fontes públicas; **os atributos são estimativas minhas** (a partir do perfil conhecido de cada um) e ficam marcados como tal. Os plantéis mudam, por isso podem ficar desatualizados.
- Consequência de equilíbrio: a UAE tem os melhores ciclistas; o equilíbrio das provas tem de ser medido com o plantel real (o jogador começa como favorito forte). Fica o ajuste de dificuldade para depois, se for fácil de mais.
- Uso pessoal, sem publicação.

## Objetivos
- 20 ciclistas por equipa (as 10 equipas reais), com especialidade: **trepador, sprinter, clássico, rolador, gregário**, e atributos coerentes com ela.
- Antes de cada prova, o jogador **convoca 7 e marca o líder**. Há sugestão automática para a prova (um toque para largar).
- As equipas rivais escolhem os seus 7 pela prova e pela condição (forma e fadiga).
- Quem não corre recupera (já acontece: a fadiga de quem não corre baixa para metade).
- O líder de cada equipa passa a ser escolhido por prova, e o sprinter da equipa é o melhor sprint entre os restantes.

## Não-objetivos
Treino, evolução, idade, potencial, lesões, contratos, mercado, finanças (passos 2b a 4). Sem mudar o motor da corrida.

## Anti-objetivos
Ecrã de convocatória pesado (tem de dar para largar com um toque); gravações antigas a falhar sem aviso.

## Decisões minhas (a rever)
- **Papéis na corrida** (líder, sprinter, gregário) são decididos na convocatória e passados ao motor; a especialidade é uma propriedade do ciclista, separada.
- **Composição:** vem dos plantéis reais (cada corredor tem a sua especialidade). Atributos por regra: principal da especialidade 60–95 (estrelas de topo 90+), os outros derivados; gregários generalistas 35–70. Ajustes manuais para as estrelas conhecidas.
- **Escolha dos rivais:** pontuação do ciclista para a prova (pavé: clássicas + resistência; subidas: montanha + clássicas; plano com final de sprint: sprint + resistência) menos penalização de fadiga e forma; líder = maior pontuação; os 6 seguintes por pontuação mais um sprinter.
- **Sugestão para o jogador:** a mesma regra dos rivais.
- **Recuperação:** mantém-se a regra atual (fadiga = antiga × 0,5 + 0,2 × desgaste); quem não corre tem desgaste 0.
- **Gravação:** a versão do jogo sobe para 2; gravações antigas deixam de carregar (só "Novo jogo"), com aviso no menu.
- **Classificação de ciclistas:** 200 ciclistas; a tabela do painel continua a mostrar o top 5.

## Ecrãs
Fluxo: Painel → "Ver prova" → Resumo → **Convocatória** → Largar. A convocatória lista o plantel por especialidade com forma, fadiga e marca de líder; tocar escolhe/retira, toque longo (ou botão) marca o líder; o botão "Largar" só fica ativo com 7 e um líder; botão "Sugestão" repõe a escolha automática.

## Abordagens consideradas
- A. Tudo de uma vez (plantel, convocatória, treino, evolução): demasiado grande para validar.
- **B. Duas fatias (escolhida pelo utilizador):** 2a plantel e convocatória; 2b treino e evolução.
- C. Só convocatória: deixa o treino para depois das finanças.

## Deixado ao construtor
Fórmulas exatas de atributos por especialidade, aspeto dos ecrãs, textos.
