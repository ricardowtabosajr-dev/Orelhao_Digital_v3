"""Grava a narração ("Ouvir") da Mandala com voz neural, a partir de scripts/mandala/narracao.json.

Uso:
  python scripts/mandala/gerar-narracao.py              grava só os áudios que faltam
  python scripts/mandala/gerar-narracao.py wifi oi      regrava estes (chaves do narracao.json)
  python scripts/mandala/gerar-narracao.py --todos      regrava tudo
Saída: public/portfolio/assets/audio/<chave>.mp3
"""
import asyncio, json, re, sys, pathlib
import edge_tts

RAIZ = pathlib.Path(__file__).resolve().parents[2]
F, M = "pt-BR-FranciscaNeural", "pt-BR-AntonioNeural"
VELOCIDADE, TOM = "-3%", "-2Hz"  # um pouco mais grave e pausada: tom de locução

# M = masculina (solidez, segurança, infraestrutura); F = feminina (relacionamento, nuvem, atendimento).
# Chave sem voz aqui: usa a do painel (ex.: "starlink.t2" usa a de "starlink"); sem nenhuma, F.
VOZES = {
    "stfc": M, "centrais": F, "onprem": M, "unificada": F, "nuvem": F, "callcenter": F, "omni": F,
    "colab": F, "colab.t0": M, "colab.t1": F, "unificada.t0": M, "unificada.t1": F,
    "facial": F, "monit": M, "perim": M, "analitica": F, "acesso": M, "suporte": M, "wifi": F,
    "inteligentes": M, "inteligentes.t0": M, "inteligentes.t1": M, "inteligentes.t2": F,
    "cases": F, "cases.c0": F, "cases.c1": M, "cases.c2": F, "cases.c3": M, "cases.c4": M,
    "cases.c5": F, "cases.c6": M, "cases.c7": F,
    "veiculos": M, "firewall": M, "redes": M, "iot": M, "fibra": M, "audiovideo": F,
    "colr": F, "orelhao": F, "qr": F, "vivo": F, "parceiros": F, "tplink": M, "starlink": M,
    "oi": M, "metodo": F,
}

# pronúncia de siglas, números, unidades e termos em inglês (a ordem importa)
TROCAS = [
    (r"\*", ""),
    (r"24/7", "vinte e quatro horas por dia, sete dias por semana"),
    (r"\b24 h\b", "24 horas"),
    (r"\bR\$ ?3 milh", "três milh"), (r"mais de R\$ 3 milhões", "mais de três milhões de reais"),
    (r"\b4G\+", "quatro G mais"), (r"\bSFP\+", "S F P mais"),
    (r"\bUC4X\b", "U C 4 X"), (r"\b4K\b", "quatro K"), (r"\bUltra HD\b", "ultra agá dê"), (r"\bHD\b", "agá dê"),
    (r"(\d[\d.]*)\+", r"mais de \1"), (r"\+\s?(\d)", r"mais de \1"), (r"(\d+)\"", r"\1 polegadas"),
    (r"(\d) Mbps\b", r"\1 megabits por segundo"), (r"(\d) Gbps\b", r"\1 gigabits por segundo"),
    (r"\b10G\b", "10 gigabits"), (r"(\d) ms\b", r"\1 milissegundos"), (r"(\d) km\b", r"\1 quilômetros"),
    (r"(\d) kg\b", r"\1 quilos"), (r"(\d) m²", r"\1 metros quadrados"), (r"(\d) W\b", r"\1 watts"),
    (r"(\d+) x (\d+) cm\b", r"\1 por \2 centímetros"), (r"\bIP67\b", "I P 67"), (r"\bCat6\b", "categoria 6"),
    (r"\bAC1200\b", "A C 1200"), (r"\bBE19000\b", "B E 19 mil"), (r"\bBE800\b", "B E 800"), (r"\bMR600\b", "M R 600"),
    (r" \(SIM\)", ""), (r"\bTP-Link\b", "T P Link"), (r"\bPoE\b", "P O E"),
    (r"\bWi-Fi\b", "uai-fai"), (r"\bWebex\b", "Uébex"), (r"\bCXone\b", "C X one"),
    (r"\bVoIP\b", "vôip"), (r"\bSaaS\b", "sás"), (r"\bUCCaS\b", "U C C ás"),
    (r"\bIoT\b", "I o T"), (r"\bPABX\b", "pábix"), (r"\bSTFC\b", "S T F C"), (r"\bCOLRs?\b", "C O L R"),
    (r"\bLPR\b", "L P R"), (r"\bOCR\b", "O C R"), (r"\bURA\b", "ura"), (r"\bACD\b", "A C D"),
    (r"\bDDR\b", "D D R"), (r"\bCRM(s)?\b", "C R M"), (r"\bAPI\b", "A P I"), (r"\bPMMG\b", "P M M G"),
    (r"\bUFU\b", "U F U"), (r"\bTI\b", "T I"), (r"\bTIC\b", "T I C"), (r"\bIA\b", "I A"), (r"\bKPIs?\b", "K P I"),
    (r"\bCFTV\b", "C F T V"), (r"\bLGPD\b", "L G P D"), (r"\bTRT\b", "T R T"), (r"\bLED\b", "léd"),
    (r"\bBH\b", "Bê Agá"), (r"\bMG\b", "Minas Gerais"), (r"\bS\.A\.", "S A"), (r"\bex\.:", "por exemplo,"),
    (r"\b0([1-9]) (?=[A-ZÁÉÍÓÚ])", r"Passo \1: "),
    (r"tridígitos / 0800", "tridígitos e zero oitocentos"),
    (r"\bOn-Premises\b|\bOn-premises\b", "on premises"), (r"\bOmnichannel\b", "omnichânel"), (r"\bWhatsApp\b", "uatsápi"),
    (r"\bTeams\b", "Tims"), (r"\bBroadWorks\b", "Brodiuorks"), (r"\b[Ss]ite survey\b", "sáite sârvei"),
    (r"\bVideowall\b", "Vídeo uól"), (r"\bvideowall\b", "vídeo uól"), (r"\bmesh\b", "méch"),
    (r"\bRoll On Roll Off\b", "Rôl ón, rôl óf"), (r"\bfacilities\b", "facílitis"), (r"\bBig Data\b", "Big Dêita"),
    (r"\bSEBRAE\b", "Sebrai"), (r"\bANATEL\b", "Anatel"), (r"\bMÉTODO\b", "Método"), (r"\bOI\b", "Oi"),
    (r"\s·\s", ", "), (r"\s—\s", ", "), (r"\s/\s", " barra "),
]


def preparar(t):
    for a, b in TROCAS:
        t = re.sub(a, b, t)
    return t


def voz(k):
    return VOZES.get(k) or VOZES.get(k.split(".")[0]) or F


async def main():
    textos = json.loads((RAIZ / "scripts/mandala/narracao.json").read_text(encoding="utf8"))
    saida = RAIZ / "public/portfolio/assets/audio"
    saida.mkdir(parents=True, exist_ok=True)
    pedidas = [a for a in sys.argv[1:] if not a.startswith("--")]
    todos = "--todos" in sys.argv
    for k in pedidas:
        if k not in textos:
            sys.exit(f"chave desconhecida: {k}")
    for k, txt in textos.items():
        arq = saida / f"{k}.mp3"
        if pedidas and k not in pedidas:
            continue
        if not pedidas and not todos and arq.exists():
            continue
        await edge_tts.Communicate(preparar(txt), voz(k), rate=VELOCIDADE, pitch=TOM).save(str(arq))
        print("ok", k, "(" + ("M" if voz(k) == M else "F") + ")", arq.stat().st_size // 1024, "KB")


asyncio.run(main())
