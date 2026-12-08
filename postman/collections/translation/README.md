# Verificar o serviço de tradução

```bash
postman collection lint postman/collections/translation
postman collection run postman/collections/translation --report-events=false
```

As três consultas usam frases de exemplo, sem letras de músicas, para verificar detecção automática de inglês, espanhol e alemão, tradução para português e preservação das quebras de linha. Cada consulta contém três asserções.

O endpoint `https://translate.googleapis.com/translate_a/single` é público, não oficial e não exige chave. Parâmetros utilizados: `client=gtx`, `sl=auto`, `tl=<destino>`, `dt=t` e `q=<texto>`. A tradução fica em `response[0][i][0]`; concatenar os segmentos preserva as quebras de linha quando o serviço as mantém. A extensão traduz versos separadamente se a quantidade de linhas da resposta mudar.

Em 08/12/2026, uma consulta HTTPS via curl retornou HTTP 200, origem `en`, “Bom dia\nBoa noite” e `Access-Control-Allow-Origin: *`. A execução das três consultas pelo Postman chegou ao serviço real, mas recebeu HTTP 429 em todas elas: nove asserções falharam, saída 1. Isso confirma uma limitação de disponibilidade neste cliente ou rede; não comprova sucesso para espanhol e alemão. Não houve execução com mock nem publicação em workspace. A busca pública do Orbit não encontrou um contrato aplicável a este endpoint.

Os testes locais em `tests/translation.test.mjs` usam respostas simuladas para verificar alinhamento, cache, cancelamento, erros e tentativa posterior. Eles validam o código cliente, sem estabelecer disponibilidade ou qualidade do Google Translate. Em 08/12/2026, o usuário confirmou o funcionamento dentro do Spotify após instalar a extensão; esse teste manual não elimina os limites de disponibilidade observados acima.
