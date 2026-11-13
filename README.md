# CDE · Conta de Energia — 0.4.3

Aplicativo Android de acompanhamento de energia. Esta é uma versão de teste, com dados salvos no aparelho e sem login.

## Instalar

Abra `CDE-0.4.3-teste.apk` no Android. O pacote é assinado para testes e não é uma versão publicada na Play Store. Ao atualizar uma instalação anterior com a mesma assinatura, use a opção de atualização para manter seus cadastros. Desinstalar o aplicativo ou limpar seu armazenamento remove os dados locais.

## Navegação e cadastro rápido

A barra inferior tem **Home, Histórico, Cadastrar, Medidor e Perfil**. A Home reúne somente a fatura atual e a previsão. O gráfico mensal fica no Histórico. A aba **Medidor** reúne o registro de leituras, o valor acumulado, as datas e a edição do ciclo.

O botão **+ Cadastrar**, circular e destacado na barra inferior, abre opções flutuantes para fatura, leitura, aparelho e medidor. **Meus cadastros** mantém o acesso aos registros e à edição. O menu fecha pelo botão de fechar, toque fora, Escape ou voltar do Android. Os formulários e os dados existentes são preservados.

## Primeiro acesso

1. Escolha **Ver tutorial** ou **Pular tutorial**.
2. Informe seu nome e a empresa de energia. Equatorial é a opção inicial, editável.
3. Escolha se deseja permitir câmera e notificações. Recusar mantém o cadastro manual disponível.
4. Comece a cadastrar suas contas. O tutorial pode ser revisto no Perfil.

O app começa vazio para novos usuários. O Perfil permite explorar uma demonstração, armazenada separadamente dos seus dados.

## Cadastrar uma fatura

Em Cadastro → Fatura de energia, escolha câmera, galeria ou digitação manual. Preencha:

- Mês de referência, valor e vencimento.
- Consumo faturado, leitura anterior e leitura atual na fatura.
- Data da leitura anterior, data da leitura atual e data da próxima leitura.
- Bandeira desta fatura: Verde, Amarela, Vermelha 1, Vermelha 2, Não informada ou Mais de uma bandeira no ciclo.

A bandeira fica salva nos detalhes da fatura e pode ser editada. O cadastro mostra seu adicional oficial por kWh, mantendo cinco casas decimais (amarela: R$ 0,01885/kWh = R$ 1,885/100 kWh). O adicional é proporcional ao consumo, antes de tributos e benefícios; não é uma cobrança fixa por conta. A seleção não altera o total digitado nem o consumo registrado, e não é somada novamente ao valor da conta. Faturas antigas sem esse campo continuam como **Não informada**. Se houve mais de uma bandeira, selecione a opção correspondente e confira os períodos discriminados na conta.

A escolha descreve a conta já emitida. Para a próxima previsão, use **Configurar minha conta → bandeiras dos meses do ciclo**. Assim, uma conta antiga não troca as hipóteses dos meses futuros. Valores de bandeira reconferidos na [ANEEL em 27/10/2026](https://www.gov.br/aneel/pt-br/assuntos/tarifas/bandeiras-tarifarias). A bandeira excepcional de escassez hídrica não é uma opção atual: seu valor histórico era R$ 14,20/100 kWh, conforme a [publicação oficial da Agrese/ANEEL](https://agrese.se.gov.br/aneel-tire-suas-duvidas-sobre-a-bandeira-escassez-hidrica/), e não R$ 9,49. Não é aplicada às novas faturas.

Dinheiro usa centavos com vírgula e milhares com ponto: **1.234,56**. Digitar **1234,5** formata para **1.234,50** ao sair do campo. Mais de dois dígitos de centavos é rejeitado.

Consumo e leituras usam o padrão brasileiro: **8.539 = 8539 kWh**, **8.539,125 = 8539,125 kWh**. Também aceitam **8539** sem separador. Uma confirmação mostra o valor interpretado antes de salvar. Essa regra substitui o ponto decimal das versões anteriores; os números já salvos não são reinterpretados automaticamente. Faturas de valor zero são permitidas. Os campos permitem casas decimais variáveis; cálculos usam a precisão numérica do JavaScript. Valores projetados são arredondados para exibição.

As leituras devem crescer com o tempo. As datas devem estar na ordem anterior → atual → próxima, com ciclos de 1 a 90 dias. Leituras medidas não podem ter data futura. O consumo faturado é registrado separadamente: pode diferir da diferença das leituras por ajustes da distribuidora.

A fatura mais recente define o próximo ciclo: começa na sua leitura atual e termina na data da próxima leitura. Faturas antigas não substituem esse ciclo. Uma conta anterior à versão 0.2 pode continuar no histórico; ao editar, complete os novos campos.

O reconhecimento da foto sugere os campos quando encontra rótulos conhecidos. Confira cada número e data; layouts diferentes podem exigir preenchimento manual. O OCR processa as fotos no aparelho e não guarda um arquivo de imagens das suas faturas.

## Próxima fatura

Na aba **Medidor**, toque em **Registrar leitura** e escolha câmera, galeria ou digitação para informar a numeração do visor e a data. Uma animação precede o resultado. Sem ciclo cadastrado, informe a leitura e a data da última fatura, a leitura/data atual e a próxima data de medição. Em Histórico → Leituras, edite ou exclua uma leitura para recalcular a previsão. Uma leitura menor exige conferência; não gera consumo negativo.

O medidor é a base principal: **(leitura atual − leitura inicial) ÷ dias decorridos × dias do ciclo**. Os aparelhos são uma comparação complementar e não são somados ao consumo do medidor. Sem leitura, a previsão principal mostra **Dados insuficientes**. Datas civis são calculadas sem interferência de horário ou fuso. Leituras já estão em kWh e não são divididas por 1.000. O painel separa consumo medido, média diária, restante previsto, total do ciclo e data da leitura usada.

Exemplo validado: leitura **8.227 em 25/09/2026**, **8.539 em 24/10/2026** e próxima medição em **27/10/2026** → **312 kWh medidos**, 29 dias decorridos, ciclo de 32 dias, média de 10,75862069 kWh/dia e **344,28 kWh previstos**.

## Cadastro de aparelhos

Escolha apenas uma forma de informar consumo. Os campos e a prévia se adaptam à opção:

- **Watts (W):** potência ÷ 1.000 × horas por dia × dias de uso × quantidade. Horas de 0 a 24; dias de uso até os dias do período. Potência baixa não é rejeitada só por ser baixa.
- **kWh/mês:** consumo da etiqueta × quantidade, proporcional aos dias usando referência de 30 dias. Não multiplica as horas novamente.
- **kWh/ano:** sem horas documentadas do ensaio, mostra somente a média mensal da etiqueta (anual ÷ 12) e sua proporção para o período, identificadas como referência. Com horas anuais e fonte documentadas, permite uma proporção pelas horas/dias de uso, identificada como aproximação; não inventa potência nominal.
- **Consumo medido:** kWh e datas inicial/final da medição. Se foi uma unidade, multiplica a quantidade; se foi o conjunto, não multiplica novamente.

Potência/consumo de aparelhos e tarifas aceitam vírgula ou ponto decimal, **sem separadores de milhares**. As unidades são salvas separadamente. W é potência; BTU/h é capacidade térmica; Wh/Wh é eficiência. Os 4 W de standby não representam o consumo de refrigeração.

O cadastro antigo de ar-condicionado com **5,59 W** é sinalizado para revisão: o valor fica registrado como eficiência de **5,59 Wh/Wh**, sem inventar uma potência substituta. O consumo fica desconhecido, não zero. A comparação dos aparelhos informa quando é parcial ou inclui referências de etiquetas; nunca acrescenta esse consumo à previsão do medidor.

## Configurar minha conta

Abra **Perfil → Configurar minha conta**, também disponível na Home, e escolha **Enviar foto da fatura** ou **Preencher manualmente**. Os detalhes de benefício, tributos e itens adicionais ficam em seções recolhidas.

- Selecione apenas um benefício já aplicado na fatura: sem benefício; Baixa renda/Tarifa Social; BPC/Tarifa Social; Desconto Social; ou não sei. O app não concede nem aprova benefícios.
- Use a tabela ANEEL da distribuidora/estado ou informe a tarifa residencial, sua fonte e vigência pela fatura. Indique se já inclui tributos e bandeira. Tarifas por kWh aceitam ponto ou vírgula decimal, sem milhares, e preservam as casas informadas (por exemplo, **1,157477**). Informe também o estado da unidade.
- Para Desconto Social manual, informe também a tarifa oficial da subclasse para os primeiros 120 kWh, da mesma distribuidora e vigência.
- Informe iluminação pública separadamente. Zero significa ausência de cobrança confirmada pelo usuário; não há isenção automática.
- Se a tarifa não inclui tributos, informe o total em reais **deste ciclo**, declare isenção conforme a fatura ou deixe pendente. O valor deve cobrir também os tributos sobre a bandeira. Não se presume uma alíquota nacional. O resultado definitivo depende da base tributável da distribuidora.
- Escolha as bandeiras dos meses do ciclo. Cores conhecidas vêm do histórico ANEEL; meses ainda não publicados ficam **Não informada** até haver uma escolha explícita de cenário. Ausente não significa verde. Leituras intermediárias delimitam o consumo; sem leitura na virada do mês, o intervalo é distribuído pelos dias, com aproximação identificada. A soma dos meses preserva o consumo total.
- Em **Outras cobranças ou descontos**, adicione nome, tipo, valor e recorrência. Itens recorrentes exigem vigência inicial e permitem data final; entram integralmente nos ciclos que cruzam essa vigência. Itens pontuais ficam vinculados às datas do ciclo e não são repetidos no seguinte. Benefício bruto/líquido de fatura anterior não é importado como desconto fixo.

Configurações ficam salvas com data da última atualização. **Conferir pela foto da fatura** abre câmera ou galeria no Android. O OCR sugere tarifa e iluminação quando encontra rótulos claros e mostra o texto reconhecido. Quando explicitamente rotuladas, distingue tarifa com/sem tributos e já reduzida; se houver as duas bases, prefere a tarifa sem tributos. Informações ambíguas exigem conferência. Confirme campos, enquadramento, tributos e vigência antes de salvar.

### Benefícios e composição

Antes dos tributos:

- Tarifa Social/BPC: `max(kWh − 80, 0) × tarifa residencial sem tributos`. BPC usa o mesmo cálculo, sem acumulação. Não há faixas antigas de 65%, 40% ou 10%.
- Desconto Social: `min(kWh, 120) × tarifa da subclasse + max(kWh − 120, 0) × tarifa residencial`. Não há 80 kWh gratuitos nem percentual nacional fixo.
- Bandeira na Tarifa Social: incide sobre o excedente aos 80 kWh, conforme a regra ANEEL dos mesmos descontos da tarifa social na bandeira.

**Energia após benefício + tributos + bandeira + iluminação pública + outras cobranças − outros descontos = previsão da conta.** Componentes são arredondados aos centavos antes da soma para o total reconciliar com a composição exibida. Desconto maior que as cobranças aparece como crédito estimado.

Tributos e bandeiras já incluídos na tarifa não são somados novamente. Uma tarifa já reduzida por benefício não recebe outro desconto; é necessário conferir a tarifa normal antes de calcular. Uma tarifa com tributos/bandeira não é usada como tarifa líquida para aplicar benefício: o app pede uma base adequada. Tributos em reais ficam vinculados ao ciclo. Não há isenção automática de iluminação, tributos ou outras cobranças.

Ao salvar uma leitura, a tela **Leitura salva** mostra **Valor até esta leitura** em reais e os kWh já consumidos; abaixo fica a previsão até a próxima medição. O mesmo valor acumulado aparece na aba **Medidor**. **Ver cálculo até a leitura** abre a composição referente somente ao consumo já medido. Editar ou excluir leituras recalcula os valores. Iluminação, tributos em reais e outros itens cadastrados para o ciclo entram por inteiro, conforme indicado, e não são cobrados novamente a cada registro.

Dados monetários incompletos geram **Estimativa parcial**: o subtotal conhecido fica visível, com as pendências no detalhamento e acesso direto para completar a conta. Tanto o valor acumulado quanto a previsão usam essa identificação. Sem tarifa válida ou sem leitura, nenhum valor é inventado: aparece um atalho para informar a tarifa, sem substituir a ausência por R$ 0,00. Alertas de fatura alta continuam exigindo composição completa. O total da última fatura dividido pelo consumo não é usado como tarifa. As cobranças adicionais à tarifa são explicadas pela [ANEEL](https://www.gov.br/aneel/pt-br/assuntos/tarifas/entenda-a-tarifa/custo-da-energia-que-chega-aos-consumidores), consultada em 13/11/2026; esta atualização não altera o catálogo nem as regras dos benefícios.

O intervalo é `[início, próxima medição)`. A franquia mensal do benefício não reinicia a cada mês de calendário dentro do mesmo ciclo. Não foi confirmada, nas fontes oficiais acessíveis consultadas, uma fórmula específica de proporcionalidade para ciclos diferentes de 30 dias: nesses ciclos, a previsão monetária fica parcial até informar **franquia confirmada e sua fonte para aquele ciclo**, em Tarifas e franquia do benefício. Não se inventa proporcionalidade. Mudanças de tarifa ou bandeira usam os intervalos das leituras disponíveis; lacunas são distribuídas por dia e identificadas como aproximação. A previsão usa fórmulas e OCR local e não substitui a fatura emitida.

### Fontes e vigência

Regras conferidas em **24/10/2026**, registradas em `src/billing.js`. Catálogo em `src/regulatory-data.js`, com vigências, resolução, linha da base ANEEL e data da consulta.

- [Tarifa Social — Lei 12.212, alterada pela Lei 15.235/2025](https://www.planalto.gov.br/ccivil_03/_ato2007-2010/2010/lei/l12212.htm): primeiros 80 kWh desde 05/07/2025.
- [Desconto Social — Lei 10.438, com alterações de 2025](https://www.planalto.gov.br/ccivil_03/leis/2002/l10438compilada.htm): subclasse dos primeiros 120 kWh desde 01/01/2026.
- [ANEEL — tarifas homologadas](https://dadosabertos.aneel.gov.br/dataset/tarifas-distribuidoras-energia-eletrica): recurso `fcf2906c-7c32-4b9b-a637-054e7a5234f4`. B1 residencial convencional, tarifa de aplicação, sem SCEE. TE + TUSD, convertidos de R$/MWh para R$/kWh; sem tributos, iluminação e bandeiras.
- [ANEEL — bandeiras](https://www.gov.br/aneel/pt-br/assuntos/tarifas/bandeiras-tarifarias): REH 3.306/2024, desde 01/04/2024. Verde zero; amarela 0.01885; vermelha 1 0.04463; vermelha 2 0.07877 R$/kWh.
- [ANEEL — dúvidas sobre bandeiras](https://www.gov.br/aneel/pt-br/assuntos/tarifas/bandeiras-tarifarias/faq-bandeiras-tarifarias): descontos da Tarifa Social e incidência de tributos na bandeira.

O catálogo local contempla Equatorial PA, PI, MA, AL, GO, CEA/AP e CEEE-D/RS nas vigências disponíveis. **Não se atualiza automaticamente.** O snapshot de GO encerra em 21/10/2026: ciclos posteriores pedem conferência/manual, sem prolongar a vigência. Não cobre geração distribuída/SCEE, tarifa branca nem outras classes. Bandeiras futuras são cenários, não anúncios oficiais.

### Preservação dos dados

A migração preserva faturas, leituras, aparelhos, perfil e tema. A tarifa antiga é trazida para conferência sem presumir ausência de tributos. Valores fixos antigos viram um item recorrente identificado para revisão. Antes de migrar, é salva uma cópia nas preferências locais (`cde-data-guest-backup-v2`, `cde-data-guest-backup-v3` ou equivalente da versão/demonstração). Valores antigos ambíguos como 8.539, anteriormente armazenados como fração, pedem confirmação: manter o número ou corrigir para milhares. Nenhuma leitura é multiplicada automaticamente. A projeção afetada fica pendente até conferir. A migração pode repetir sem duplicar registros. As configurações antigas são arquivadas e deixam de alimentar o cálculo anterior. Atualize o APK sem desinstalar para manter os dados.

## Alerta de fatura alta

O limite é **o valor da última fatura**, conforme solicitado. Com notificações permitidas, uma previsão baseada em leitura real e acima desse limite gera uma notificação local ao salvar/atualizar dados. O app limita o aviso a uma vez por ciclo e fatura de referência. Também mostra o aviso na previsão. Dados de demonstração, ciclos encerrados e previsões parciais não geram notificações. O alerta exige uma composição sem pendências.

O app não se conecta automaticamente ao medidor nem à distribuidora. Não monitora o consumo com o aplicativo fechado. É necessário atualizar as leituras para receber um alerta baseado em dados novos. Os alertas podem ser desativados no Perfil; permissões negadas podem ser alteradas nas configurações do Android.

## Desenvolvimento e validação

Requisitos: Node.js 22+, Java 21, Android SDK 36 e Android Build Tools. Capacitor 8, Vite, JavaScript e ML Kit. As versões verificadas estão em `package-lock.json`.

```sh
npm ci
npm test
npm run build
npx cap sync android
```

Abra `android` no Android Studio ou configure `android/local.properties` com o SDK e execute no Windows:

```powershell
.\android\gradlew.bat -p android :app:assembleDebug
```

APK gerado em `android/app/build/outputs/apk/debug/app-debug.apk`. Para prévia no navegador: `npm run dev`. Câmera, galeria com OCR e notificações são nativas e só operam no APK; a prévia web permite testar os cadastros, tutorial, temas e cálculos.

Validação da versão 0.4.3: navegação com cinco opções, menu flutuante e fluxo de leitura conferidos na prévia web. **83 testes automatizados aprovados**, incluindo valor acumulado versus projetado, subtotal parcial com pendências, falta de tarifa, zero calculado, crédito, atualização de leituras e preservação dos benefícios e encargos; além dos testes de bandeiras, precisão, vigência, preservação dos dados, exemplo 312/344,28 kWh, formatos brasileiros, aparelhos, migração, OCR e alertas. O caso histórico de **R$ 299,39** foi validado como referência, sem repetir benefício bruto/líquido em ciclos futuros. Ainda é necessário testar permissões, câmera, OCR e entrega das notificações em um Android físico.

## Referências e licenças

- [Câmera e permissões do Capacitor](https://capacitorjs.com/docs/apis/camera)
- [Notificações locais do Capacitor](https://capacitorjs.com/docs/apis/local-notifications)
- [ML Kit Text Recognition](https://developers.google.com/ml-kit/vision/text-recognition/v2/android)

Fonte Manrope sob SIL Open Font License (`public/fonts/OFL.txt`); ícones Lucide sob ISC. O ícone CDE foi criado em vetor para este projeto.
