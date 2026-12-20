# Modo de campeonato: comportamento implementado e limites

## Implementado no código
- A IA P2 controla sozinha um conjunto de ações enquanto o modo estiver ativo.
- Recebe toques/botões e diagonais analógicas que passam pelo controle virtual, teclado mapeado e Gamepad API; reconhece classes simples de ataque, pulo, defesa e direção.
- Guarda transições locais por jogo e gênero, e pode antecipar ações repetidas do P1 depois que há amostras suficientes.
- Registra manualmente vitória/derrota da sessão, mantém placar da temporada atual e histórico geral local por jogo, impede registrar duas vezes a mesma sessão e ajusta suavemente o peso das estratégias usadas.
- A seleção de dificuldade e as respostas táticas continuam em funcionamento sem serviço externo.

## Não prometer como pronto para torneio sem validação
- Não há detecção automática universal de KO/fim de round, vencedor nem tela de seleção. Para a IA usar os resultados, alguém precisa tocar em P2 venceu ou P2 perdeu depois da luta.
- A memória e o placar ficam neste navegador/aparelho; não sincronizam entre aparelhos nem formam um servidor ou tabela oficial do campeonato anual.
- A leitura visual é heurística; não compreende universalmente barra de vida, personagens, animações ou regras específicas de cada ROM. As sequências de golpes também variam por jogo e lutador.
- A rotação de personagem envia um passo de cursor e confirma; menus/grade/ordem variam e não há como garantir outro personagem sem integração ou teste específico por ROM.
- Isto é aprendizado local baseado em padrões e feedback manual, não uma IA competitiva certificada nem garantia de vitória. Antes de chamar de pronto para campeonato, validar partida completa, inputs, derrota/vitória, troca de personagem, múltiplos jogos e aparelhos com o dono da ROM.
