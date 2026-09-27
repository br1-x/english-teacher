"""
Kontent vositalari reyestri — MCP shaklida (Model Context Protocol).

Nega MCP shakli?  Kelajakda shu vositalar (scraper, qidiruv, tarjima) ni
tashqi MCP klientga ochish ehtimoli bor. Agar shakl boshidan MCP'ga mos
bo'lsa, keyinchalik "o'girish" qatlami yozish shart emas — reyestr
`list_tools()` / `call_tool()` ni allaqachon to'g'ri qaytaradi.

MCP'da vositani uchta narsa tavsiflaydi:
    name         — noyob nom ("ieltsextremes.fetch_article")
    description  — model o'qiydigan izoh. AI shunga qarab vositani tanlaydi,
                   shuning uchun uni "odam uchun hujjat" emas, "model uchun
                   ko'rsatma" sifatida yozish kerak.
    inputSchema  — JSON Schema. Argumentlar shu sxema bo'yicha tekshiriladi.

Ishlatilishi:
    from services.content.registry import registry

    @registry.tool(
        name="salom",
        description="Salomlashadi.",
        input_schema={"type": "object", "properties": {"ism": {"type": "string"}},
                      "required": ["ism"]},
    )
    async def salom(args: dict) -> dict:
        return {"text": f"Salom, {args['ism']}!"}
"""

from __future__ import annotations

import json
import logging
from collections.abc import Awaitable, Callable
from dataclasses import dataclass
from typing import Any

logger = logging.getLogger(__name__)

# Vosita ishlovchisi: argumentlarni oladi, natija (dict) qaytaradi.
ToolHandler = Callable[[dict[str, Any]], Awaitable[dict[str, Any]]]

# JSON Schema'ning biz qo'llab-quvvatlaydigan turlari. To'liq JSON Schema
# emas — ataylab. To'liq validatsiya uchun `jsonschema` paketi kerak bo'lardi,
# lekin bizga faqat "argument yetarlimi va turi to'g'rimi" ma'lumoti yetadi.
_JSON_TYPES: dict[str, tuple[type, ...]] = {
    "string": (str,),
    "integer": (int,),
    "number": (int, float),
    "boolean": (bool,),
    "array": (list,),
    "object": (dict,),
}


class ToolError(RuntimeError):
    """Vosita chaqiruvidagi xatolik (model ko'radigan xabar bilan)."""


class ToolNotFound(ToolError):
    """Reyestrda bunday nom yo'q."""


class ToolArgumentError(ToolError):
    """Argumentlar `inputSchema` ga mos kelmadi."""


@dataclass(slots=True)
class ContentTool:
    """Bitta vosita: tavsifi + ishlovchisi."""

    name: str
    description: str
    input_schema: dict[str, Any]
    handler: ToolHandler

    def descriptor(self) -> dict[str, Any]:
        """
        MCP `tools/list` elementining aynan o'zi.

        Kalit nomlari MUHIM: `inputSchema` (camelCase), `input_schema` emas —
        MCP protokoli shunday talab qiladi.
        """
        return {
            "name": self.name,
            "description": self.description,
            "inputSchema": self.input_schema,
        }


def _type_matches(value: Any, expected: str) -> bool:
    """Qiymat JSON Schema turiga mos keladimi."""
    # `bool` — `int` ning vorisi (True == 1). `integer`/`number` uchun uni
    # alohida rad etamiz, aks holda `true` "1" deb qabul qilinardi.
    if expected in ("integer", "number") and isinstance(value, bool):
        return False
    return isinstance(value, _JSON_TYPES[expected])


def validate_arguments(schema: dict[str, Any], arguments: dict[str, Any]) -> None:
    """
    Argumentlarni JSON Schema bo'yicha tekshiradi.

    Faqat ishlatadigan qismlarimizni qo'llab-quvvatlaymiz:
    `type`, `properties`, `required`, `enum`. Noma'lum kalitlarga
    tegilmaydi (qo'shimcha maydon — xato emas).
    """
    for key in schema.get("required", []):
        if key not in arguments or arguments[key] is None:
            raise ToolArgumentError(f"Majburiy argument yetishmayapti: {key!r}")

    properties = schema.get("properties", {})
    for key, value in arguments.items():
        if value is None:
            continue
        rule = properties.get(key)
        if not isinstance(rule, dict):
            continue  # sxemada yo'q kalit — o'tkazib yuboramiz

        expected = rule.get("type")
        if isinstance(expected, str) and expected in _JSON_TYPES:
            if not _type_matches(value, expected):
                raise ToolArgumentError(
                    f"Argument {key!r} {expected} bo'lishi kerak, "
                    f"lekin {type(value).__name__} keldi."
                )

        allowed = rule.get("enum")
        if isinstance(allowed, list) and value not in allowed:
            raise ToolArgumentError(
                f"Argument {key!r} quyidagilardan biri bo'lishi kerak: {allowed}."
            )


class ToolRegistry:
    """Vositalar to'plami. Bitta global nusxa — `registry`."""

    def __init__(self) -> None:
        self._tools: dict[str, ContentTool] = {}

    # ------------------------------------------------------------ Ro'yxat
    def register(self, tool: ContentTool) -> ContentTool:
        """Vositani qo'shadi. Bir xil nom qayta ro'yxatdan o'tsa — xato."""
        if tool.name in self._tools:
            raise ValueError(f"Vosita allaqachon ro'yxatdan o'tgan: {tool.name!r}")
        self._tools[tool.name] = tool
        logger.debug("Vosita ro'yxatga olindi: %s", tool.name)
        return tool

    def tool(
        self,
        *,
        name: str,
        description: str,
        input_schema: dict[str, Any] | None = None,
    ) -> Callable[[ToolHandler], ToolHandler]:
        """
        Dekorator ko'rinishi:

            @registry.tool(name="...", description="...")
            async def handler(args): ...
        """
        schema = input_schema or {"type": "object", "properties": {}}

        def decorator(handler: ToolHandler) -> ToolHandler:
            self.register(
                ContentTool(
                    name=name,
                    description=description,
                    input_schema=schema,
                    handler=handler,
                )
            )
            return handler

        return decorator

    def get(self, name: str) -> ContentTool:
        try:
            return self._tools[name]
        except KeyError:
            raise ToolNotFound(f"Bunday vosita yo'q: {name!r}") from None

    def names(self) -> list[str]:
        return sorted(self._tools)

    def descriptors(self) -> list[dict[str, Any]]:
        """MCP `tools/list` javobi (nom bo'yicha tartiblangan — barqaror)."""
        return [self._tools[n].descriptor() for n in self.names()]

    # ----------------------------------------------------------- Chaqiruv
    async def call(self, name: str, arguments: dict[str, Any] | None = None) -> dict[str, Any]:
        """
        Vositani chaqiradi va MCP `tools/call` javobini qaytaradi:

            {"content": [{"type": "text", "text": "<JSON>"}], "isError": false}

        Xato bo'lsa ham OSHKORA qaytaramiz (`isError: true`) — istisno
        tashlamaymiz. Sabab: MCP'da xato ham natija hisoblanadi, model uni
        o'qib boshqa yo'l tanlashi mumkin. Istisno tashlasak, model nima
        bo'lganini bilmay qolardi.
        """
        tool = self.get(name)
        args = arguments or {}

        try:
            validate_arguments(tool.input_schema, args)
            payload = await tool.handler(args)
        except ToolError as exc:
            logger.warning("Vosita xatosi (%s): %s", name, exc)
            return _text_result(f"Xato: {exc}", is_error=True)
        except Exception as exc:  # noqa: BLE001 — tarmoq/parsing xatolari har xil
            logger.exception("Vosita kutilmagan xato berdi: %s", name)
            return _text_result(
                f"Kutilmagan xato: {type(exc).__name__}: {exc}", is_error=True
            )

        return _text_result(json.dumps(payload, ensure_ascii=False))


def _text_result(text: str, *, is_error: bool = False) -> dict[str, Any]:
    """MCP natija konverti (matnli kontent)."""
    result: dict[str, Any] = {"content": [{"type": "text", "text": text}]}
    if is_error:
        result["isError"] = True
    return result


# Yagona global reyestr — routerlar va vositalar shundan foydalanadi.
registry = ToolRegistry()
