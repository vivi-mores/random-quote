# Random Quote

Aplicativo de frases aleatórias convertido para Expo e React Native, com TypeScript e suporte a Android, iOS e web.

Mantém as 365 frases originais, o visual azul e branco, a leitura em voz alta e a cópia para a área de transferência. O botão de compartilhar gera uma imagem do cartão: no Android/iOS abre o compartilhamento nativo; na web baixa `quote.png`.

O código-fonte foi alinhado ao Expo `58.1.2`, React Native `0.88.2` e Expo Status Bar `58.0.6`. Os artefatos de código `2` foram gerados antes desse ajuste e não foram reconstruídos. Para outro envio a uma faixa de teste ou produção, use um código maior que os já enviados. O Compartilhamento interno de apps permite reutilizar códigos.

## Executar

Instale uma versão LTS do Node.js compatível com o Expo SDK 58 e execute nesta pasta:

```sh
npm install
npm start
```

Abra o QR code no Expo Go compatível com o SDK do projeto.

```sh
npm run android   # abre em um emulador Android ou aparelho conectado
npm run ios       # abre no simulador iOS (requer macOS)
npm run web       # abre no navegador
```

No PowerShell com scripts bloqueados, use `npm.cmd` e `npx.cmd` no lugar de `npm` e `npx`.

## Verificar e exportar

```sh
npm run typecheck
npx expo install --check
npm run build
npx expo export --platform all
```

`npm run build` exporta a versão web para `dist/`. O comando `expo export` gera os bundles JavaScript e assets; para gerar APK/AAB/IPA, configure um build com EAS ou as ferramentas nativas.

O comando `npm run deploy` continua disponível para publicar no GitHub Pages. O caminho `/random-quote` está configurado em `experiments.baseUrl` no `app.json`. Remova essa opção para hospedar a versão de produção na raiz de um domínio.

## Atualizar o app existente no Google Play

O pacote Android configurado é `com.motivationalphrases365`.

A versão anterior tem código `1`. A atualização está configurada como versão pública `1.0.1`, código `2`.

### Compilar no Windows sem conta Expo/EAS

O build pode ser feito nesta máquina com Java, Android SDK/NDK e Gradle. O Expo CLI instalado no projeto gera os arquivos nativos; não é necessário usar o serviço de build nem fazer login no Expo.

```powershell
npm.cmd run setup:android:local
npm.cmd run build:android:local
```

O primeiro comando baixa as ferramentas oficiais do Google para `.android-sdk/`, verifica o checksum do download e aceita as licenças do SDK. Requer o Java incluído no Android Studio ou `JAVA_HOME` configurado. O download inicial inclui SDK 37, build tools, NDK e CMake e pode ocupar alguns GB. As ferramentas e o cache do Gradle ficam ignorados pelo Git.

O segundo comando gera o projeto Android, lê a assinatura de `credentials.json` e compila AAB e APK de produção. Confere o certificado da assinatura, o pacote, o código da versão, API de destino mínima 36 e os alinhamentos ZIP e ELF de 16 KB das bibliotecas de 64 bits. Os arquivos validados são copiados para `artifacts/random-quote-1.0.1-2.aab` e `artifacts/random-quote-1.0.1-2.apk`. Ainda é necessário testar a execução no Android, incluindo um aparelho ou emulador com páginas de 16 KB.

O helper inclui as bibliotecas de execução do Java do Android Studio no ambiente do CMake. O plugin local limita os caminhos de objetos C++ a 240 caracteres para o Ninja no Windows. A minificação Java/Kotlin e a remoção de recursos estão desativadas para reduzir o tempo do build; o pacote fica maior. O app exige Android 7 ou superior.

Para retomar uma compilação sem gerar novamente o projeto nativo, use `npm.cmd run build:android:local -- --skip-prebuild`, desde que `app.json`, os plugins e as dependências nativas não tenham mudado.

### Envio e publicação após aprovação

A preferência é publicar assim que o Google aprovar. No Play Console, em **Publishing overview / Visão geral da publicação**, mantenha **Managed publishing / Publicação gerenciada** desativada para usar a publicação padrão. Após a ativação da nova chave, envie o AAB, teste a instalação pela faixa interna e depois envie a versão de produção para revisão. Não há uma data exata garantida de lançamento, porque o prazo da análise é definido pelo Google.

Referências: [build local](https://docs.expo.dev/guides/local-app-production/) e [publicação de atualizações](https://support.google.com/googleplay/android-developer/answer/9859751).

### Alternativa com build na nuvem do Expo

O fluxo abaixo exige adaptar ou desativar o plugin `withLocalAndroidSigning` na nuvem: ele usa arquivos privados locais que não estão no Git. Para este lançamento, use os artefatos do build local acima.

Antes do build de produção:

1. Consulte o maior código de versão já enviado ao Play Console, incluindo faixas de teste. Configure `expo.android.versionCode` em `app.json` com um inteiro maior e ajuste `expo.version` para a versão pública desejada.
2. Reutilize a chave de upload do app existente. Se ela estiver em outro serviço, exporte-a e configure as credenciais no EAS. Uma chave nova só será aceita após o procedimento correspondente no Play Console.
3. Leia e resolva as pendências exibidas na Central de políticas, conforme o aviso específico.

Depois de configurar a versão e as credenciais:

```sh
npx eas-cli@latest login
npx eas-cli@latest build:configure --platform android
npx eas-cli@latest build --platform android --profile production
```

O perfil `production` de `eas.json` gera um AAB para a loja. Baixe o arquivo ao terminar o build, envie primeiro a uma versão de teste interno e confira a instalação e as funcionalidades antes de promover a versão para produção. O perfil `preview` gera um APK para instalação direta.

Os bundles produzidos por `expo export` não são arquivos AAB. AAB e APK de produção foram gerados localmente em `artifacts/random-quote-1.0.1-2.aab` e `artifacts/random-quote-1.0.1-2.apk`. A assinatura de upload, o código 2, a API de destino 36, a configuração PAGE_ALIGNMENT_16K do AAB e o alinhamento ZIP/ELF de 34 bibliotecas de 64 bits passaram nas verificações. O código 2 já foi enviado ao Play Console; o status da revisão deve ser consultado no painel. A execução em aparelho/emulador de 16 KB ainda não foi testada.

### Nova chave de upload preparada

Como a chave anterior foi perdida, uma nova chave RSA de 2.048 bits foi gerada localmente. O perfil de produção usa `credentialsSource: "local"` e lê `credentials.json`.

- Chave privada: `.credentials/upload-keystore.jks`.
- Certificado público para solicitar a redefinição no Play Console: `.credentials/upload_certificate.pem`.
- Alias e senhas: `credentials.json`.

Esses arquivos estão ignorados pelo Git. Guarde uma cópia segura do keystore e de `credentials.json`; o certificado público sozinho não permite assinar atualizações.

SHA-256 do novo certificado: `47:35:DC:0D:4A:33:8D:2B:A1:1D:88:B9:AA:DB:CE:A6:C3:93:FD:4B:E2:80:A4:9E:B3:75:E2:62:1F:17:75:87`.

Se o app estiver inscrito no Play App Signing, abra a página de assinatura do app no Play Console. Em **Certificado da chave de upload**, solicite a redefinição, informe a perda da chave e anexe o certificado PEM acima. A proprietária enviou a solicitação de redefinição. O Play Console informou que a nova chave está em processamento e será válida em 9 de dezembro de 2026, às 21h27, no fuso exibido pelo Console. É possível preparar o AAB antes disso; o envio com a nova chave deve aguardar a ativação. O código numérico da versão anterior é 1; a atualização usa 2. O build foi concluído sem usar conta ou serviço de build do Expo.

Procedimento oficial: [redefinição da chave de upload](https://support.google.com/googleplay/android-developer/answer/9842756?hl=pt-BR).

### Avisos de API de destino e páginas de 16 KB

O Expo SDK 58 instalado usa `targetSdkVersion` 36 e `compileSdkVersion` 37 por padrão, atendendo ao nível de API solicitado no aviso recebido. Na compilação do código 2, o React Native 0.88.1 e o Expo Modules Core habilitaram `ANDROID_SUPPORT_FLEXIBLE_PAGE_SIZES=ON` na compilação nativa. A compatibilidade final com 16 KB precisa ser conferida no AAB/APK compilado e em um ambiente Android com páginas de 16 KB.

Após o build, verifique o destino Android no Play Console e confira o alinhamento das bibliotecas nativas com o APK Analyzer do Android Studio. Para verificar também a configuração de alinhamento ZIP do AAB, use o bundletool:

```powershell
java -jar C:\caminho\bundletool.jar dump config --bundle=C:\caminho\app.aab | Select-String 'alignment'
```

O resultado esperado é `PAGE_ALIGNMENT_16K`. Esse teste de configuração do AAB complementa a análise do alinhamento ELF de cada biblioteca nativa e o teste em dispositivo/emulador de 16 KB; sozinho não confirma todos esses requisitos.

Referências: [Expo SDK 58](https://docs.expo.dev/versions/v58.0.0/) e [suporte a páginas de 16 KB no Android](https://developer.android.com/guide/practices/page-sizes?hl=pt-br).

## Estrutura do projeto

- `index.ts`: entrada registrada com `registerRootComponent`.
- `app.json`: configuração do Expo.
- `src/App.tsx`: interface com componentes React Native.
- `src/en.json`: frases originais, disponíveis offline.
- `src/copy.ts` e `src/speak.ts`: área de transferência e voz com módulos Expo.
- `src/shareQuote.ts`: captura e compartilhamento de imagem no Android/iOS.
- `src/shareQuote.web.ts`: download de imagem no navegador.

A leitura depende das vozes disponíveis no sistema. No iPhone, desative o modo silencioso para ouvir. Na web, a cópia exige um contexto seguro (HTTPS ou localhost).

Documentação: [Expo](https://docs.expo.dev/), [Speech](https://docs.expo.dev/versions/latest/sdk/speech/), [Clipboard](https://docs.expo.dev/versions/latest/sdk/clipboard/) e [Sharing](https://docs.expo.dev/versions/latest/sdk/sharing/).
