from fastapi import APIRouter, File, HTTPException, UploadFile
from fastapi.responses import FileResponse
from pydantic import BaseModel

from api.deps import agente_valido, checar_limites, nome_arquivo_valido, trava_mestre, trava_turno
from rpg.config import carregar_agentes
from rpg.fichas import calcular_situacao
from rpg.tokens_manager import CATEGORIAS, listar_tokens
from rpg import turno as t
from services import combate

router = APIRouter(tags=["turno"])


class MapaIn(BaseModel):
    largura: int
    altura: int


class AparenciaIn(BaseModel):
    ajuste: str
    grade: str


class AreaIn(BaseModel):
    nome: str
    x: int
    y: int
    largura: int
    altura: int
    paredes: bool = True


class ParedesIn(BaseModel):
    paredes: bool


class ObstaculoIn(BaseModel):
    nome: str = ""
    x: int
    y: int
    largura: int
    altura: int


class TamanhoIn(BaseModel):
    largura: int
    altura: int


class PosicaoIn(BaseModel):
    x: int
    y: int


class TokenIn(BaseModel):
    categoria: str
    arquivo: str


class OrdemIn(BaseModel):
    ordem: int | None = None


class FilaIn(BaseModel):
    ids: list[str]  # participantes na ordem de iniciativa; os ausentes ficam sem ordem


class AjusteStatusIn(BaseModel):
    nome: str
    delta: int


class GrupoResumoIn(BaseModel):
    agentes: list[str]
    resumo: str = ""


class ResumoCombateIn(BaseModel):
    grupos: list[GrupoResumoIn]


class SugerirIn(BaseModel):
    agente: str


class FichaTokenIn(BaseModel):
    conteudo: str
    status: list[dict] = []
    atributos: list[dict] = []


def _estado() -> dict:
    if not t.turno_ativo():
        return {"ativo": False, "turno": None, "empates": []}
    dados = t.sincronizar_personagens(carregar_agentes())
    for k in dados["tokens"]:  # situação calculada na hora, nunca gravada
        k["situacao"] = calcular_situacao(k["ficha_dados"].get("status", []))
    return {"ativo": True, "turno": dados, "empates": t.verificar_empates(dados)}


def _exigir_ativo() -> dict:
    dados = t.carregar_turno()
    if not dados:
        raise HTTPException(409, "Modo por turnos não está ativo.")
    return dados


@router.get("/turno")
def obter():
    with trava_turno():
        return _estado()


@router.post("/turno/iniciar")
def iniciar():
    with trava_turno():
        if not t.turno_ativo():
            t.iniciar_turno(carregar_agentes())
        return _estado()


@router.delete("/turno")
def encerrar():
    with trava_turno():
        combate.limpar_marca()
        t.encerrar_turno()
        return _estado()


@router.post("/turno/proxima")
def proxima():
    with trava_turno():
        ok, msg, evento = t.avancar_proxima_acao(_exigir_ativo())
        if ok and evento == "inicio":
            combate.marcar_inicio()
        sugerir = ok and evento == "nova_rodada" and combate.deve_sugerir()
        return {"ok": ok, "mensagem": msg, "combate": {"sugerir": sugerir}, **_estado()}


@router.get("/turno/combate/trechos")
def trechos_combate():
    return combate.trechos()


@router.post("/turno/combate/resumo")
def resumir_combate(body: ResumoCombateIn):
    grupos = [{"agentes": [agente_valido(a) for a in g.agentes], "resumo": g.resumo} for g in body.grupos]
    with trava_mestre():
        combate.aplicar(grupos)
    return combate.trechos()


@router.post("/turno/combate/sugerir")
def sugerir_resumo(body: SugerirIn):
    agente = agente_valido(body.agente)
    checar_limites(1)
    with trava_mestre():
        return {"resumo": combate.sugerir(agente)}


@router.post("/turno/mapa", status_code=201)
def criar_mapa(body: MapaIn):
    with trava_turno():
        _exigir_ativo()
        try:
            t.criar_mapa(body.largura, body.altura)
        except ValueError as e:
            raise HTTPException(400, str(e))
        return _estado()


@router.delete("/turno/mapa")
def excluir_mapa():
    with trava_turno():
        _exigir_ativo()
        if not t.excluir_mapa():
            raise HTTPException(404, "Não há mapa.")
        return _estado()


@router.put("/turno/mapa")
def redimensionar_mapa(body: MapaIn):
    with trava_turno():
        _exigir_ativo()
        try:
            if not t.redimensionar_mapa(body.largura, body.altura):
                raise HTTPException(404, "Não há mapa.")
        except ValueError as e:
            raise HTTPException(400, str(e))
        return _estado()


@router.put("/turno/mapa/aparencia")
def aparencia_mapa(body: AparenciaIn):
    with trava_turno():
        _exigir_ativo()
        try:
            if not t.aparencia_mapa(body.ajuste, body.grade):
                raise HTTPException(404, "Não há mapa.")
        except ValueError as e:
            raise HTTPException(400, str(e))
        return _estado()


_MAX_IMAGEM_MAPA = 50 * 1024 * 1024


@router.get("/turno/mapa/imagem")
def imagem_mapa():
    caminho = t.caminho_imagem_mapa()
    if not caminho:
        raise HTTPException(404, "Mapa sem imagem.")
    return FileResponse(caminho)


@router.post("/turno/mapa/imagem")
def enviar_imagem_mapa(imagem: UploadFile = File(...)):
    dados = imagem.file.read(_MAX_IMAGEM_MAPA + 1)
    if len(dados) > _MAX_IMAGEM_MAPA:
        raise HTTPException(413, "Imagem maior que 50 MB.")
    with trava_turno():
        _exigir_ativo()
        try:
            if not t.salvar_imagem_mapa(imagem.filename or "", dados):
                raise HTTPException(404, "Não há mapa.")
        except ValueError as e:
            raise HTTPException(400, str(e))
        return _estado()


@router.delete("/turno/mapa/imagem")
def remover_imagem_mapa():
    with trava_turno():
        _exigir_ativo()
        if not t.remover_imagem_mapa():
            raise HTTPException(404, "Não há mapa.")
        return _estado()


@router.post("/turno/areas", status_code=201)
def criar_area(body: AreaIn):
    with trava_turno():
        _exigir_ativo()
        try:
            t.adicionar_area(body.nome, body.x, body.y, body.largura, body.altura, body.paredes)
        except ValueError as e:
            raise HTTPException(400, str(e))
        return _estado()


@router.put("/turno/areas/{area_id}/paredes")
def definir_paredes(area_id: str, body: ParedesIn):
    with trava_turno():
        _exigir_ativo()
        if not t.definir_paredes(area_id, body.paredes):
            raise HTTPException(404, "Área não encontrada.")
        return _estado()


@router.delete("/turno/areas/{area_id}")
def remover_area(area_id: str):
    with trava_turno():
        _exigir_ativo()
        if not t.remover_area(area_id):
            raise HTTPException(404, "Área não encontrada.")
        return _estado()


@router.post("/turno/obstaculos", status_code=201)
def criar_obstaculo(body: ObstaculoIn):
    with trava_turno():
        _exigir_ativo()
        try:
            t.adicionar_obstaculo(body.nome, body.x, body.y, body.largura, body.altura)
        except ValueError as e:
            raise HTTPException(400, str(e))
        return _estado()


@router.delete("/turno/obstaculos/{obstaculo_id}")
def remover_obstaculo(obstaculo_id: str):
    with trava_turno():
        _exigir_ativo()
        if not t.remover_obstaculo(obstaculo_id):
            raise HTTPException(404, "Obstáculo não encontrado.")
        return _estado()


@router.put("/turno/participantes/{participante_id}/posicao")
def posicionar(participante_id: str, body: PosicaoIn):
    with trava_turno():
        _exigir_ativo()
        try:
            ok = t.posicionar_participante(participante_id, body.x, body.y)
        except ValueError as e:
            raise HTTPException(400, str(e))
        if not ok:
            raise HTTPException(404, "Participante não encontrado.")
        return _estado()


@router.put("/turno/participantes/{participante_id}/tamanho")
def redimensionar(participante_id: str, body: TamanhoIn):
    with trava_turno():
        _exigir_ativo()
        try:
            ok = t.redimensionar_participante(participante_id, body.largura, body.altura)
        except ValueError as e:
            raise HTTPException(400, str(e))
        if not ok:
            raise HTTPException(404, "Participante não encontrado.")
        return _estado()


@router.delete("/turno/participantes/{participante_id}/posicao")
def retirar_do_mapa(participante_id: str):
    with trava_turno():
        _exigir_ativo()
        if not t.retirar_do_mapa(participante_id):
            raise HTTPException(404, "Participante não encontrado.")
        return _estado()


@router.post("/turno/tokens", status_code=201)
def adicionar_token(body: TokenIn):
    if body.categoria not in CATEGORIAS:
        raise HTTPException(404, "Categoria inexistente.")
    arquivo = nome_arquivo_valido(body.arquivo)
    if arquivo not in listar_tokens(body.categoria):
        raise HTTPException(404, "Token não encontrado.")
    with trava_turno():
        _exigir_ativo()
        t.adicionar_token_ao_turno(body.categoria, arquivo)
        return _estado()


@router.delete("/turno/tokens/{token_id}")
def remover_token(token_id: str):
    with trava_turno():
        _exigir_ativo()
        if not t.remover_token_do_turno(token_id):
            raise HTTPException(404, "Token não encontrado.")
        return _estado()


@router.put("/turno/tokens/{token_id}/ficha")
def ficha_token(token_id: str, body: FichaTokenIn):
    with trava_turno():
        _exigir_ativo()
        if not t.atualizar_ficha_token(token_id, body.model_dump()):
            raise HTTPException(404, "Token não encontrado.")
        return _estado()


@router.post("/turno/tokens/{token_id}/status/ajustar")
def ajustar_status_token(token_id: str, body: AjusteStatusIn):
    with trava_turno():
        _exigir_ativo()
        if not t.ajustar_status_token(token_id, body.nome, body.delta):
            raise HTTPException(404, "Token ou status não encontrado.")
        return _estado()


@router.put("/turno/participantes/{participante_id}/ordem")
def ordem(participante_id: str, body: OrdemIn):
    with trava_turno():
        _exigir_ativo()
        if not t.atualizar_ordem_participante(participante_id, body.ordem):
            raise HTTPException(404, "Participante não encontrado.")
        return _estado()


@router.put("/turno/fila")
def fila(body: FilaIn):
    # Reordenação por arrastar: a posição na lista vira a ordem de iniciativa (1..n).
    with trava_turno():
        dados = _exigir_ativo()
        todos = {p["id"] for p in dados["personagens"] + dados["tokens"]}
        if any(i not in todos for i in body.ids) or len(set(body.ids)) != len(body.ids):
            raise HTTPException(400, "Lista de participantes inválida.")
        for p in dados["personagens"] + dados["tokens"]:
            p["ordem"] = body.ids.index(p["id"]) + 1 if p["id"] in body.ids else None
        t.salvar_turno(dados)
        return _estado()
