# Distribuição Android — preparação M03.08

## Testes atuais
Continue usando `bash scripts/build-netlify.sh`, APK debug, mesma chave de assinatura e publicação manual de netlify-dist. Não publique o APK debug como versão comercial.

## Release local (opcional)
Use um keystore de release próprio fora do repositório e fora de netlify-dist; mantenha backup protegido. Não reutilize debug. Configure no terminal privado as quatro variáveis abaixo; senhas devem ser lidas interativamente, nunca colocadas em histórico, arquivos versionados, logs ou scripts.

```bash
export OUTLAND_RELEASE_KEYSTORE=/caminho/absoluto/privado/release.jks
read -r -p 'Alias: ' OUTLAND_RELEASE_ALIAS; export OUTLAND_RELEASE_ALIAS
read -r -s -p 'Senha do keystore: ' OUTLAND_RELEASE_STORE_PASSWORD; echo; export OUTLAND_RELEASE_STORE_PASSWORD
read -r -s -p 'Senha da chave: ' OUTLAND_RELEASE_KEY_PASSWORD; echo; export OUTLAND_RELEASE_KEY_PASSWORD
gradle --no-daemon :app:assembleRelease :app:bundleRelease
unset OUTLAND_RELEASE_STORE_PASSWORD OUTLAND_RELEASE_KEY_PASSWORD OUTLAND_RELEASE_ALIAS OUTLAND_RELEASE_KEYSTORE
```
Use o mesmo SDK/JDK/Gradle da compilação local de testes. Verifique o APK de release com apksigner e o AAB com jarsigner antes de distribuir. O release com outra chave não atualiza o debug existente: exporte o save antes de qualquer migração. Não há troca de assinatura automática.

## Gate de lançamento comercial (pendente)
- Teste em dispositivos reais e versões WebView diferentes, compatibilidade, FPS, temperatura, memória, recuperação de contexto e lifecycle.
- Revisar todas as licenças de assets e código, política de privacidade, suporte, classificação indicativa, termos, branding e propriedade intelectual.
- Verificar requisitos vigentes da loja para SDK alvo, assinatura, distribuição e declaração de dados antes de enviar. Não inferir aprovação pela existência do AAB.
- Separar build testado de release; validar hash, versão, assinatura e rollback; preservar saves.
Nenhuma publicação comercial ou submissão à loja foi realizada. Sem workflows.
