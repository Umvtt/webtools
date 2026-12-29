// Old links go to the new address. A shared answer keeps its code.
const shared = new URLSearchParams(location.search).get("r");
location.replace(
	`https://dustprint.umvtt.workers.dev/${/^[\da-f]{12}$/.test(shared ?? "") ? `?r=${shared}` : ""}`,
);
