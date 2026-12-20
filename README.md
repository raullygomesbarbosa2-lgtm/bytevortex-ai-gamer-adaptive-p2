# ByteVortex AI Gamer — P2 adaptativo

App React/TypeScript empacotado para Android via Capacitor/WebView.

## IA P2

O P2 aprende pares de classes de entrada do P1 e pode adaptar a estratégia após padrões repetidos. O histórico fica local no navegador, sem serviço de nuvem. É uma heurística adaptativa experimental, não rede neural.

## Troca de personagem

Na barra do emulador existe a ação **P2 perdeu**: quando você detectar uma derrota, leve o jogo à tela de seleção do personagem e toque nela. O P2 avança uma posição entre direções e confirma; a posição é salva por gênero de jogo para tentar não repetir o percurso imediatamente. Jogos têm grades, ordem, botões de confirmação e regras de equipe diferentes, então esse atalho não consegue detectar derrota nem garantir automaticamente um personagem específico em todas as ROMs.

## Build e testes

GitHub Actions tenta compilar um APK debug via Capacitor. A build automatizada não equivale a validar o emulador, a IA ou o seletor de personagem em aparelho. Não acompanha ROMs/BIOS.
