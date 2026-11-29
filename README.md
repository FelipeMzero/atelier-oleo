# 🎨 Atelier Óleo — Pintura a Óleo & Estilo Van Gogh

Aplicação web de alta fidelidade artística construída em **HTML5, CSS3 e JavaScript puro (Canvas 2D)**. Transforme qualquer fotografia, pincelada por pincelada, em uma obra de arte com física visual de tinta fresca, acabamento em relevo 3D (*Impasto*) e iluminação direcional de galeria sobre tela de linho texturizada.

Disponível online via **GitHub Pages**: [https://felipemzero.github.io/atelier-oleo/](https://felipemzero.github.io/atelier-oleo/)

---

## ✨ Dois Modelos Principais de Pintura

### 1. 🎨 Modelo Pintura a Óleo Clássica (Fine Art & Realismo de Galeria)
- **Técnica**: Pinceladas orgânicas contínuas guiadas pelo tensor de estrutura das arestas reais da foto.
- **Física de Pincel**: Simulação de cerdas naturais de porco/marta com multi-filamentos, arrasto viscoso de óleo de linhaça e velaturas translúcidas.
- **Variações Incluídas**:
  - **Galeria Clássica**: Equilíbrio refinado entre suavidade pictórica e relevo sutil.
  - **Retrato & Alta Fidelidade**: Máxima precisão para preservar feições, olhos, lábios e expressões com traços finos.
  - **Alla Prima & Espátula**: Pinceladas largas e empastadas com alto relevo de tinta a óleo pura.

### 2. 🌻 Modelo Pintura Estilo Van Gogh (Pós-Impressionismo Rítmico)
- **Técnica**: Campo de fluxo de vórtices Kolmogorov (*Curl Noise*) combinado à tesselação rítmica de *taches* (dashes).
- **Vibração Cromática (*Broken Color*)**: Justaposição óptica de pigmentos puros lado a lado (azul cobalto, amarelo cromo, ocre dourado, verde esmeralda e vermillon), recriando a ressonância visual pós-impressionista sem misturar cores em tons cinzentos.
- **Proteção Estrita de Feições**: O campo de turbilhão se adapta dinamicamente à saliência dos contornos faciais, mantendo o rosto 100% nítido e reconhecível enquanto o fundo, vestimentas e cabelos ondulam com expressividade cósmica.
- **Variações Incluídas**:
  - **Noite Estrelada**: Vórtices cósmicos em azul e ouro inspirados na obra-prima de Saint-Rémy.
  - **Girassóis & Arles**: Vibração quente e solar com contrastes esmeralda e ocres terrosos.
  - **Retrato Expressivo**: Pinceladas densas e esculturais moldando a volumetria facial.

---

## 🔬 Arquitetura do Motor Gráfico (`oil-engine.js`)

1. **Construção Progressiva em 4 Camadas de Mestre**:
   - **Camada 1/4 (Imprimatura & Bloqueio Tonal)**: Lavagem quente translúcida (Sombra Queimada / Ocre) ancorando os valores de claro-escuro (*Chiaroscuro*).
   - **Camada 2/4 (Modelagem & Planos de Cor)**: Bloqueio estrutural de massas cromáticas e transições volumétricas.
   - **Camada 3/4 (Pinceladas Rítmicas & Textura)**: Pinceladas fluidas a óleo ou tesselação de traços rítmicos de Van Gogh.
   - **Camada 4/4 (Detalhamento Fino & Impasto 3D)**: Realces de luz especular em tinta fresca e traços de alta definição.
2. **Shader Tridimensional de Impasto & Iluminação de Museu**:
   - Mapa de altura físico com sulcos de cerdas e cristas de tinta levantada pela pressão do pincel.
   - Iluminação difusa por foco direcional de museu (topo-esquerda) e **Oclusão de Cavidades Ambiente** (sombras suaves nos vales entre as pinceladas).
   - Brilho especular do verniz damar e óleo de linhaça sobre os picos de tinta.
3. **Emolduramento de Museu & Exportação**:
   - Emolduramento em tempo real com molduras clássicas em Ouro Imperial, Mogno Nobre ou Galeria Ébano, passe-partout de linho creme, plaqueta gravada e assinatura personalizada.
4. **Comparador Antes / Depois**:
   - Divisor deslizante interativo para inspeção minuciosa entre a foto original e o quadro pintado.

---

## 📁 Estrutura do Repositório

```text
├── index.html              # Interface do atelier e controles responsivos
├── css/
│   ├── reset-variables.css # Paleta de cores, tipografia clássica e tokens de design
│   ├── layout.css          # Grid do workspace, cavalete e painel lateral
│   └── components.css      # Estilização dos cards de modelo, molduras e controles
└── js/
    ├── presets.js          # Definições técnicas dos modelos (Óleo e Van Gogh) e Broken Color
    ├── samples.js          # Cenas procedurais de demonstração (Noite Estrelada, Girassóis, Toscana)
    ├── oil-engine.js       # Motor gráfico 2D/3D (Fluxo Curl, Impasto, Cerda e Iluminação)
    ├── frame-exporter.js   # Sistema de emolduramento e exportação em alta resolução
    └── app.js              # Controlador principal da aplicação e animação em 60fps
```
