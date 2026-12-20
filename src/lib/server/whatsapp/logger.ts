import type { UserFacingSocketConfig } from '@whiskeysockets/baileys';

type BaileysLogger = NonNullable<UserFacingSocketConfig['logger']>;

const logger: BaileysLogger = {
	level: 'silent',
	child(_obj) {
		return logger;
	},
	trace(_obj, _message) {},
	debug(_obj, _message) {},
	info(_obj, _message) {},
	warn(_obj, _message) {},
	error(_obj, _message) {}
};

export const silentBaileysLogger = logger;
