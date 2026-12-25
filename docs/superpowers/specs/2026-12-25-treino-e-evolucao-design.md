# Treino e evolução (passo 2b) — desenho

## Intenção e porquê
Depois do 2a o plantel é real e a convocatória escolhe 7 de 20, mas os atributos nunca mudam e nada passa de uma prova para a seguinte, além da fadiga. Este passo dá consequências a longo prazo às escolhas: treinar um jovem, gerir um veterano, perder um ciclista por lesão. É o que torna a convocatória uma decisão de gestão e não só "os melhores".

## Decidido pelo utilizador
- Treino **por ciclista** (opção 1): o jogador escolhe o atributo que cada um treina, com botão "automático".
- A idade de reforma **não é fixa** (não é "aos 38"): varia de ciclista para ciclista.
- Aprovou o resto do desenho abaixo.

## Objetivos
- Cada ciclista tem um **foco de treino** (um dos 6 atributos ou "automático" = atributo principal da especialidade). As equipas rivais treinam sempre em automático.
- Os atributos evoluem: ganhos após cada prova, ajuste de idade na "Nova época".
- Cada ciclista tem um **potencial** (teto) estimado. O jogador vê só uma indicação larga ("alto / médio / baixo") nos seus ciclistas com menos de 25 anos, nunca o número.
- **Lesões:** uma queda numa prova pode lesionar quem caiu (1 a 3 provas de paragem). Lesionado não é convocável e a sugestão ignora-o; vale para os rivais.
- **Reforma variável:** cada ciclista tem uma idade de reforma entre 35 e 40 anos, escondida, determinada ao começar o jogo (por semente e id). Ao reformar-se, a equipa recebe um jovem fictício (neo-profissional) para o plantel não encolher.

## Regras (valores de partida; a afinar na medição)
- **Ganho por prova:** `taxa = base × fatorIdade × margem`, onde `margem` é a distância do atributo ao potencial (0 no teto). Quem correu treina a metade, quem ficou de fora treina por inteiro. Os ganhos acumulam em frações e o atributo sobe 1 ponto quando chega a um inteiro; nunca passa do potencial nem de 99.
- **Idade** (época de 2026 + (época − 1) − ano de nascimento): até 23 bónus de crescimento; 24–29 auge; 30–33 declínio lento em montanha, sprint e resistência; 34 ou mais declínio mais rápido. O declínio aplica-se na "Nova época", não por prova.
- **Potencial:** por regra a partir do escalão e da idade (jovens com margem; veteranos no teto), com pequena variação determinística por ciclista. Estimativa minha, não dado real.
- **Lesão:** probabilidade por ciclista caído a determinar na medição (alvo: perto de 1 lesionado por prova em cada 2–3 provas no total do pelotão); duração 1–3 provas.
- **Reforma:** na "Nova época" quem tem idade ≥ a sua idade de reforma sai; entra um jovem fictício (idade 19–21, escalão baixo, potencial médio-alto, nome gerado) na mesma equipa e com a mesma especialidade.
- **Realismo:** auge típico entre 25 e 30 anos, com jovens a atingirem-no cada vez mais cedo; são ordens de grandeza, não dados oficiais, e ficam marcados como estimativas.

## Ecrãs
- **Plantel** (novo, acessível do Painel): lista dos 20 por especialidade com idade, atributos, foco de treino, indicação de potencial (jovens), lesão (provas em falta). Tocar no ciclista escolhe o foco; botão "Tudo automático".
- **Convocatória:** passa a mostrar a lesão e não deixa escolher lesionados; a sugestão exclui-os.
- **Resultado da prova:** mostra o que subiu e as lesões novas da tua equipa.
- **Nova época:** mostra reformas e jovens que entram na tua equipa.

## Não-objetivos
Contratos, finanças, mercado, mudar `forma` ou `moral`, centros de treino ou staff, mudar o motor da corrida (as quedas já existem; só passam a ser lidas).

## Anti-objetivos
Um ecrã de treino pesado (tem de dar para jogar tudo em automático sem o abrir); lesões ou declínio frustrantes ao ponto de a UAE perder as estrelas em duas épocas; gravações antigas a falhar sem aviso (versão do jogo sobe para 3).

## Abordagens consideradas
- **1. Foco por ciclista (escolhida pelo utilizador):** mais controlo e sabor de gestão; custa um ecrã novo.
- 2. Plano da equipa: mais leve, menos gestão.
- 3. Só evolução automática no fim da época: mais simples, mas não é treino.

## Deixado ao construtor
Fórmulas exatas de `base`, `fatorIdade` e probabilidade de lesão (medir com várias épocas simuladas para que o plantel evolua de forma plausível), aspeto do ecrã Plantel, textos, geração de nomes dos jovens.
