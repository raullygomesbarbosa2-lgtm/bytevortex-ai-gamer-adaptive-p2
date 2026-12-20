# ByteVortex AI Gamer — P2 adaptativo

Aplicativo web React/TypeScript para emulação retrô, empacotado para Android via Capacitor/WebView.

## P2 adaptativo

O controlador do P2 registra pares de classes de entrada do P1 e, quando encontra uma resposta repetida com evidência suficiente, ajusta a estratégia para antecipar salto, defesa ou ataque. Os dados ficam no armazenamento local do navegador, separados por gênero de jogo. Não usa Gemini, serviço de nuvem nem chave de API para isso. É uma heurística adaptativa experimental, não um modelo de rede neural.

## Build

O GitHub Actions executa `npm run build`, cria o projeto Android com Capacitor e tenta gerar um APK debug. O APK não inclui ROMs/BIOS. A build automatizada não equivale a validar o comportamento da IA em partidas reais ou testar o APK em aparelho.

Android wrapper ainda precisa ser validado em dispositivo, incluindo renderização, Gamepad API e suporte dos cores Libretro no WebView.
