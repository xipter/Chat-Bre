export type JsonObjectBodyResult =
	| { ok: true; body: Record<string, unknown> }
	| { ok: false; reason: 'too_large' | 'invalid_json' | 'invalid_shape' };

export async function readJsonObject(
	request: Request,
	maxBytes: number
): Promise<JsonObjectBodyResult> {
	const contentLength = Number(request.headers.get('content-length'));
	if (Number.isFinite(contentLength) && contentLength > maxBytes) {
		return { ok: false, reason: 'too_large' };
	}

	if (!request.body) return { ok: false, reason: 'invalid_json' };
	const reader = request.body.getReader();
	const chunks: Uint8Array[] = [];
	let byteLength = 0;

	while (true) {
		const { done, value } = await reader.read();
		if (done) break;
		byteLength += value.byteLength;
		if (byteLength > maxBytes) {
			await reader.cancel();
			return { ok: false, reason: 'too_large' };
		}
		chunks.push(value);
	}

	const bytes = new Uint8Array(byteLength);
	let offset = 0;
	for (const chunk of chunks) {
		bytes.set(chunk, offset);
		offset += chunk.byteLength;
	}

	let parsed: unknown;
	try {
		parsed = JSON.parse(new TextDecoder().decode(bytes));
	} catch {
		return { ok: false, reason: 'invalid_json' };
	}

	if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
		return { ok: false, reason: 'invalid_shape' };
	}

	return { ok: true, body: parsed as Record<string, unknown> };
}
