# P2 adaptativo — alteração experimental

Ajuste no `src/engine/player2AiEngine.ts` para o adversário P2:

- aprende localmente pares de classes de entrada do jogador P1 e qual ação tende a vir em seguida;
- separa as sequências por gênero de jogo e persiste o histórico em `localStorage`;
- após pelo menos quatro ocorrências e confiança de 55%, pode antecipar salto, defesa ou ataque e ajustar a estratégia;
- sem rede, Gemini, chave de API ou serviço externo; se o armazenamento do navegador falhar, mantém a partida funcionando sem persistência.

**Limitações:** isto é uma política adaptativa simples baseada em padrões, não uma rede neural. Não foi validada em partidas reais nem em aparelho. O arquivo recebido era um pacote de código-fonte web e não incluía um projeto Android/Gradle pronto, então este pacote ainda não é um APK.
