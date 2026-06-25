import type { ExtensionAPI, ExtensionContext } from "@earendil-works/pi-coding-agent";

type Credential = ({ type?: string } & Record<string, unknown>) | undefined;

type AccountInfo = {
	provider: string;
	displayName: string;
	kind: "account" | "auth-source" | "missing";
	value: string;
	fullText: string;
};

function stringValue(value: unknown): string | undefined {
	return typeof value === "string" && value.length > 0 ? value : undefined;
}

function truncateMiddle(value: string, maxLength = 13): string {
	if (value.length <= maxLength) return value;
	const keep = Math.max(4, Math.floor((maxLength - 1) / 2));
	return `${value.slice(0, keep)}…${value.slice(-keep)}`;
}

function authSourceLabel(source: string | undefined, label?: string): string {
	switch (source) {
		case "stored":
			return "stored";
		case "runtime":
			return "runtime --api-key";
		case "environment":
			return label ? `env:${label}` : "env API key";
		case "fallback":
			return "custom fallback key";
		case "models_json_key":
			return "models.json key";
		case "models_json_command":
			return "models.json command";
		default:
			return "not configured";
	}
}

function getAccountInfo(ctx: ExtensionContext, provider: string): AccountInfo {
	const displayName = ctx.modelRegistry.getProviderDisplayName(provider);
	const credential = ctx.modelRegistry.authStorage.get(provider) as Credential;
	const status = ctx.modelRegistry.getProviderAuthStatus(provider);

	if (credential?.type === "oauth") {
		const accountId = stringValue(credential.accountId);
		if (accountId) {
			return {
				provider,
				displayName,
				kind: "account",
				value: accountId,
				fullText: `${displayName} (${provider}) accountId: ${accountId}`,
			};
		}

		const enterpriseUrl = stringValue(credential.enterpriseUrl);
		if (enterpriseUrl) {
			return {
				provider,
				displayName,
				kind: "account",
				value: enterpriseUrl,
				fullText: `${displayName} (${provider}) enterprise: ${enterpriseUrl}`,
			};
		}

		return {
			provider,
			displayName,
			kind: "auth-source",
			value: "oauth",
			fullText: `${displayName} (${provider}) OAuth configured, but no account id is stored`,
		};
	}

	if (credential?.type === "api_key") {
		return {
			provider,
			displayName,
			kind: "auth-source",
			value: "api_key",
			fullText: `${displayName} (${provider}) API key configured; no account id is stored`,
		};
	}

	const label = authSourceLabel(status.source, status.label);
	return {
		provider,
		displayName,
		kind: status.configured ? "auth-source" : "missing",
		value: label,
		fullText: `${displayName} (${provider}) ${label}`,
	};
}

function providerFromArgsOrCurrent(ctx: ExtensionContext, args: string): string | undefined {
	const requested = args.trim();
	if (requested) return requested;
	return ctx.model?.provider;
}

function updateStatus(ctx: ExtensionContext) {
	if (!ctx.hasUI) return;
	const provider = ctx.model?.provider;
	if (!provider) {
		ctx.ui.setStatus("account-status", undefined);
		return;
	}

	const info = getAccountInfo(ctx, provider);
	const value = info.kind === "account" ? truncateMiddle(info.value) : info.value;
	ctx.ui.setStatus("account-status", ctx.ui.theme.fg("accent", `acct: ${provider} ${value}`));
}

export default function accountStatus(pi: ExtensionAPI) {
	pi.on("session_start", async (_event, ctx) => {
		updateStatus(ctx);
	});

	pi.on("model_select", async (_event, ctx) => {
		updateStatus(ctx);
	});

	pi.registerCommand("account-id", {
		description: "Show the account id or safe auth source for the current provider",
		handler: async (args, ctx) => {
			const provider = providerFromArgsOrCurrent(ctx, args);
			const report = provider
				? getAccountInfo(ctx, provider).fullText
				: "No current model provider is selected.";

			ctx.ui.notify(report, "info");
			pi.sendMessage({
				customType: "account-id",
				content: report,
				display: true,
				details: { provider },
			});
		},
	});

	pi.registerCommand("account-status", {
		description: "Refresh the account status shown in the footer",
		handler: async (_args, ctx) => {
			updateStatus(ctx);
			ctx.ui.notify("Account status refreshed", "info");
		},
	});
}
