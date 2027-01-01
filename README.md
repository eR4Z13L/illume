# Illume

Site que roda no seu PC e mostra o próximo passo do seu personagem em Aion 2 Global: equipamento, soul bind, Arcanas, skills, Daevanion, Pantheon, títulos, mapa e uma conta de dano para as 9 classes, com um simulador completo de DPS para o Assassin.

[![Página inicial do Illume](demo/tela.jpg)](https://er4z13l.github.io/illume/)

**[Ver a demonstração no navegador](https://er4z13l.github.io/illume/)**, sem baixar nada: é o site de verdade com um personagem de exemplo. Para abrir o seu, baixe o programa.

## Como abrir (Windows)

1. Aqui no GitHub, clique em **Code** e depois em **Download ZIP**.
2. Clique com o botão direito no arquivo baixado e escolha **Extrair Tudo**.
3. Na pasta extraída, dê dois cliques em **Abrir Illume**.
4. Se o Windows avisar que protegeu o PC, clique em **Mais informações** e depois em **Executar assim mesmo**.

Na primeira vez ele baixa o que falta (uns 50 MB). Se você não tiver o Python, ele oferece instalar.

O site abre no navegador. Uma janela preta fica aberta junto: é o programa. Feche-a para desligar.

## Bom saber

- **Seus dados ficam com você.** O programa só lê a página pública do jogo, e o GitHub para saber se saiu versão nova. Personagens, builds e metas ficam salvos no seu navegador.
- **Não mexe no jogo.** Ele não lê nem altera nada dentro do Aion 2.
- **Lutas gravadas (opcional).** Quem usa o medidor Aion2Dps vê a própria barra e a macro na mesma disposição do jogo, e a média real de DPS ao lado da estimativa. Se o medidor também gravar as Arcanas, o Illume compara todas, inclusive as guardadas, e diz em qual vale investir.
- **Conexão com o Aion2Dps.** Uma página diz se o Illume está achando os arquivos do medidor, de que pasta lê e o que já chegou. Se ele não achar sozinho, dá para procurar no PC ou colar o caminho da pasta. Sem o medidor, o resto do site funciona igual.
- **Suas lutas por chefe (também com o medidor).** Uma página com o DPS de cada luta, o tempo parado, os golpes pelas costas e as mortes, ao lado de quem lutou junto, e em que chefe dá para ganhar mais dano. Os nomes dos outros jogadores não aparecem, e nada sai do seu PC.
- **Bosses.** Um card para cada dungeon, Transcendence e Santuário abertos no Global. Dentro, a barra de vida de cada boss com os pontos em que vem cada mecânica, o sinal que aparece antes e o que fazer. O que só um guia conta, ou em que os guias discordam, está marcado.
- **Início com o resumo e os horários do jogo.** O seu personagem no alto, quanto falta para virar o dia e a semana e para os próximos eventos, já no seu relógio, com o que é cada um, e uma apresentação de cada página com os seus dados. O que está para começar aparece também no menu, embaixo do Mapa. Os horários vêm dos guias de jogadores.
- **Combat Power em cada melhoria.** Equipamento, soul bind, pedras, Arcanas, skills, Daevanion e Pantheon mostram quanto o CP sobe ou desce e o que muda. No topo de todas as páginas fica a sua meta: Dano, Dano sem perder CP, Combat Power, os níveis de skill que você escolheu ou um jogador. O site inteiro segue essa escolha. É estimativa: o jogo não publica a fórmula, e o quanto cada ponto vale foi medido em 126 fichas públicas (`dados/sorteio.json`) e, para Ranger de 225 mil a 275 mil, em `dados/cp.json`.
- **Os sete tabuleiros do Daevanion.** Inclusive Ariel, Azphel e Marchutan: a montagem sugerida para os cristais que você tem, o que rende mais por cristal em dano e em CP, e quais nós os melhores de cada classe abrem.
- **Metas de skill.** Na página Skills você escreve o nível que quer em cada skill e vê se dá para chegar: quantos pontos passar, que nós do Daevanion abrir, que Arcanas trocar e em que peças sai +1. Um botão mostra, em qualquer meta, os níveis que dão mais Combat Power com os seus pontos, num quadro igual ao do jogo.
- **Conta de dano da sua classe.** A página Calculadora mostra de onde vem o seu dano, quanto rende um nível a mais em cada skill e quanto rende cada atributo. Soul bind, Arcanas e Pantheon usam a mesma conta. Ela foi medida em 610 lutas de chefe e conferida com fichas públicas das 9 classes. Brawler e Spiritmaster ainda têm poucas lutas. Só o dano entra: cura, defesa e bônus para o grupo ficam de fora. No Assassin há também o simulador, com a barra e a macro.
- **Presets da barra.** Guarde várias barras com nome, como PvE e PvP, cada uma com a sua ordem, macro e especializações, e compare o DPS delas lado a lado na Calculadora.
- **Lê direto do seu jogo.** Com um Aion2Dps que grave a ficha completa, CP, peças, Arcanas, skills, atributos e Daevanion vêm do que ele leu do jogo, e o site oficial só entra para dizer o nome e o desenho de uma peça nova. Dá para escolher a fonte clicando em "no jogo", embaixo de Atualizar.
- **Pede pouco ao site oficial.** Depois da primeira leitura, ele só busca de novo o que mudou, e para sozinho quando o site pede para esperar.
- **Por qual linha de soul bind começar.** Na página Equipamento, uma lista com a melhor troca de cada peça: o que tirar, em que linhas parar, quanto muda no dano e no CP, e a chance com 10, 30 e 50 peças amarelas. A ordem segue a sua meta: dano, dano sem perder CP, ou CP. O dano sai da conta da sua classe, com a sua ficha.
- **Pantheon ideal.** Mostra a montagem ideal ao lado da sua, o caminho até ela peça por peça, onde conseguir cada uma e a chance de cair.
- **Inventário.** A sua bolsa, o baú do personagem e o Server Storage numa lista só, com busca por nome, o total de cada item e onde ele está. Precisa do Aion2Dps numa versão que leia a bolsa.
- **Títulos.** Mostra os três que você usa, qual dos seus rende mais em cada vaga para a sua meta, e quais dos que faltam valem ir buscar, com o que fazer para ganhar cada um. Com o Aion2Dps ele sabe quais você tem; sem ele, dá para marcar na página.
- **Genus Insight.** Uma janela parecida com a do jogo: clique num dos cinco tipos de pet e veja as suas nove linhas, as melhores de cada vaga, quanto cada uma dá de dano e de Combat Power e a chance de sair. Diz por qual tipo começar, o que travar, por qual linha esperar e quantos cristais isso custa em média. As suas linhas vêm do Aion2Dps; sem ele, a página mostra só o que procurar em cada vaga.
- **Mapa.** São seis mapas, com cubos, teleportes, plantas, minérios, masmorras, chefes, lojas e pets. O mapa ocupa a janela toda e o painel recolhe. Você marca o que já achou ou colheu, vê onde cada pet e cada monstro nasce e pede uma rota para juntar tudo. O Illume não sabe onde você está no jogo nem o que está nascido agora. O tempo para uma planta renascer é você quem informa. O desenho do mapa vem da internet.
- **Para atualizar:** quando sai uma versão nova, aparece **Versão nova** embaixo do nome Illume. Clique, veja o que mudou e escolha **Instalar agora**. O que você salvou continua, e os arquivos trocados ficam guardados em `versao-anterior`.

## Para quem for mexer

`coletar.py`, `coreia.py`, `daelideres.py`, `especializacoes.py` e `nomes.py` só refazem os arquivos de `dados/`, e `demo/tirar.py` refaz os da demonstração. Para usar o site, ninguém precisa deles.

## Fontes

Personagens: site oficial do Aion 2. O que os melhores usam e as chances, lidos uma vez e guardados aqui: [MetaBot.gg](https://metabot.gg/en/aion-2), [Cielui](https://cielui.com/ranking), [Kisk](https://kisk.app/scoring) e [GameWith](https://gamewith.ai/aion2/en). Horários dos eventos: MetaBot.gg e [Timesaver](https://timesaver.gg/tools/aion-2/timers). Mecânicas dos bosses: guias do [Inven](https://www.inven.co.kr/webzine/news/?news=311941&site=aion2), [Aion2Data](https://aion2data.com/dungeons), MetaBot.gg e [AION2 Codex](https://aion2codex.com/dungeons), com textos nossos. Linhas do Genus Insight: [Aion 2 Timers](https://www.aion2timers.com/insight/). Especializações: uso pelo NotMeter, textos do MetaBot.gg. Danos por nível: projeto aberto Aion-2-tools. Nomes dos chefes: lidos do próprio Aion2Dps instalado no PC. Pantheon: [Raid Relay](https://raidrelay.com/aion-2-pantheon-guide), [Aion 2 Tools](https://aion2.tools/guides/pantheon), com os desenhos do [AION2 Hub](https://aion2hub.com/database?cat=Decor) e as [chances dele](https://aion2hub.com/database/drop-rates). Mapa: [allthings.how](https://allthings.how/aion-2/map/), [aion2pets.app](https://aion2pets.app), [MetaBot.gg](https://metabot.gg/en/aion-2/mounts/map) e [AION2 Hub](https://aion2hub.com/maps).

Projeto de fã, sem ligação com a NCSOFT. Imagens e nomes do jogo pertencem a ela.
