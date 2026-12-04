import { readIssuerSignature } from "@/lib/issuer-data";

// Firma de quien emite los certificados por Antídoto. Pública como la de cada empresa: va en
// las hojas. Con la versión vigente en ?v= se cachea para siempre; con otra, sin caché.
export async function GET(request: Request) {
  const file = await readIssuerSignature();
  if (!file) return new Response("No encontrado", { status: 404 });

  const current = new URL(request.url).searchParams.get("v") === file.version;
  return new Response(new Blob([file.bytes as Uint8Array<ArrayBuffer>], { type: file.mime }), {
    headers: {
      "Content-Type": file.mime,
      "Cache-Control": current ? "public, max-age=31536000, immutable" : "no-cache",
      ETag: `"${file.version}"`,
      // Si alguien abre un SVG directo en el navegador, no puede ejecutar nada.
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; img-src data:; sandbox",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
