# OUTLAND Mobile — Android Alpha

One World Software. Port independente do OUTLAND, com engine WebGL original incorporada ao APK. Base G03.10: `482321d0748c2ef09b2594a625f20e0d5af63d8e`. Nenhuma escrita no repositório outlandgame.

## Instalar no Android
Após um deploy bem-sucedido no Netlify, abra o endereço do site pelo Android e toque em Baixar APK para Android. Instale OUTLAND-mobile-debug.apk; autorize instalação dessa origem somente se necessário e revogue depois. Compare SHA256SUMS quando possível. Android 8.0+ com Android System WebView atualizado; compatibilidade e FPS dependem da GPU. Sem internet durante o jogo.

## Compilar localmente
Requisitos: JDK 17, Gradle 8.9, SDK Android 35/build-tools 35.0.0, Python 3.10+, Git e Node.js. Configure ANDROID_HOME e aceite licenças SDK. Execute `gradle --no-daemon :app:assembleDebug`. Saída: app/build/outputs/apk/debug/app-debug.apk. O script prepara a engine automaticamente, baixa somente o commit do lock e reconstrói o HTML offline. Não use o index.html antigo do upstream. A primeira compilação precisa de internet; o APK não precisa.

## Mobile Experience — M02.01–M02.08

Interface Android reorganizada para paisagem: HUD compacto, minimapa menor, navegação dedicada, ataque destacado, menus com rolagem e inventário responsivo. Mantém todos os comandos, inclusive teclado físico opcional; rótulos de atalhos desktop removidos da interface. Configurações persistentes de controles, câmera e energia na pausa, redução automática de qualidade opcional e recuperação gráfica em modo seguro. Consulte [M02](docs/M02.md).

## Mobile Polish — M03.01–M03.08

HUD reutiliza elementos, minimapa consulta chunks próximos e reduz frequência em presets leves; chuva 2D limitada e não redesenhada quando seca. Transições curtas e vibração opcional de combate/coleta. A permissão normal VIBRATE é a única nova permissão; sem rede ou armazenamento amplo. Editor de posição do joystick e oito botões na pausa, com validação de sobreposição, salvamento e restauração do padrão. Áudio procedural offline, controles de volume, carregamento, exportação local de diagnóstico e preparação de assinatura release. Consulte [M03](docs/M03.md) e [Distribuição](docs/RELEASE.md).

## Controles e saves
Paisagem, tela cheia, joystick e ações touch originais, preset Mobile inicial. Voltar abre pausa ou retorna do menu; no menu inicial/de morte oferece saída. Ao deixar o app, solicita save e pausa, sem simulação em segundo plano. O save usa localStorage sob origem HTTPS local fixa. Exportação JSON e recuperação via seletor nativo, importação JSON/GLB via seletor. Não há permissões de rede ou armazenamento amplo. Exporte o save antes de desinstalar.

## Assinatura
APK de teste, não para distribuição comercial. Por padrão o ambiente de compilação pode gerar chave debug efêmera; atualizações entre builds podem exigir desinstalação (apaga saves). Para manter atualização compatível, configure opcionalmente a variável secreta de build do Netlify OUTLAND_DEBUG_KEYSTORE_BASE64 com seu keystore debug Android (alias androiddebugkey, senha android). Nunca publique keystore. Mantenha a mesma chave. Não há envio automático à Play Store.

## Escopo
M01.01–M01.05: projeto, empacotamento, touch, ciclo de vida, saves e perfil gráfico inicial implementados. M01.06: scripts de compilação via Netlify ou ambiente local e verificação de assinatura. M01.07: homologação real pendente. Consulte docs/M01.md. Não há garantia de WebGL em todos os dispositivos; não foi realizada migração para engine nativa.

## Distribuição direta via Netlify

Importe este repositório no Netlify, branch main. O netlify.toml define `bash scripts/build-netlify.sh` e publish directory `netlify-dist`. O build baixa ferramentas oficiais verificadas, compila e valida assinatura, integridade e engine SHA do APK; só então publica a página de download. Não arraste o código-fonte no modo estático. A integração Git deve executar o build primeiro. Requer rede, espaço e tempo de build suficientes no Netlify; não há garantia de sucesso nesse ambiente até executar. Para upload manual, execute o mesmo script em Linux ou compile com SDK/Gradle já configurados e rode `bash scripts/package-netlify.sh`; envie somente a pasta netlify-dist. Configure OUTLAND_DEBUG_KEYSTORE_BASE64 como variável secreta de build para manter a assinatura entre builds; sem ela a chave debug pode mudar. Não publique chave privada. O site é um distribuidor estático, não executa o jogo nem instala automaticamente o APK.

### Correção mobile.6
Corrige `clamp is not defined` na inicialização do Android, movendo os módulos mobile para o mesmo escopo lexical do motor. O build inclui teste Node de regressão com DOM simulado. Atualize com a mesma chave de assinatura, sem desinstalar.

## M04.01 — Criar e construir
Menu mobile organizado em sete categorias, busca sem acentos, filtro de receitas fabricáveis, custos por ingrediente, estoque e posicionamento direto de estruturas prontas. As 30 receitas e a confirmação de construção do motor permanecem inalteradas. Veja [M04](docs/M04.md).

## M04.02–M04.06 — Survival Experience
Bolsa categorizada, busca e filtro de itens em estoque, seis atalhos configuráveis, acesso ao catálogo durante a prévia, abas de trabalhadores/guardas/defesa e compra/venda. As funções originais de inventário, construção e comércio continuam responsáveis pelas validações. Versão mobile.9. Consulte [M04](docs/M04.md).

## GFX-M01 — Mobile material refinement (mobile.10 experimental)

Android-only shader adaptations on the unchanged engine lock: close terrain normal detail (one dominant texture sample in Mobile), near architecture and clothing relief, and nearby water ripples/caustics. Economy and Potato retain their lightweight paths. Real shadow maps remain on Medium/High/Ultra. No new assets or gameplay changes. See [GFX-M01](docs/GFX-M01.md). Build and real-device visual/performance validation pending.

## ENV-M01 — Living environment (mobile.11 experimental)

Adds bounded cosmetic bursts on successful collection/construction and landing, nearby rain droplets, additional low mist in Mobile and subtle weather-linked atmospheric depth. Reuses existing day/night, weather, wind, lighting and fixed particle pool. No new physics, world rules, assets or dependencies. See [ENV-M01](docs/ENV-M01.md). Build and device validation pending.

## POLISH-M01 — Consolidation (mobile.12 experimental)

Offline SVG icons for existing items, inventory sorting/recipe details, immediate consumable save, cosmetic failure isolation, loading overlay optimization and diagnostic version consistency. Independent GLB packs and concept mockups are not integrated. See [POLISH-M01](docs/POLISH-M01.md).

## AUDIO-M01 — Dynamic soundscape (mobile.13 experimental)

Procedural offline surface footsteps, region/interior ambience, door/build/craft/equipment/consumable/landing cues, menu sound and lifecycle fixes. Existing combat and ambient audio retained. See [AUDIO-M01](docs/AUDIO-M01.md).
