export const getSapErrorMessage = (error: any): string => {
    let rawMessage = "";

    const nestedData = error?.response?.data?.data ?? error?.data?.data;
    if (typeof nestedData?.error === "string") {
        rawMessage = nestedData.error;
    } else if (typeof error?.response?.data?.data?.Message === "string") {
        rawMessage = error.response.data.data.Message;
    } else if (typeof error?.data?.data?.Message === "string") {
        rawMessage = error.data.data.Message;
    }

    if (!rawMessage && error?.response?.data?.detail) {
        rawMessage = error.response.data.detail;
    } else if (!rawMessage && error?.data?.detail) {
        rawMessage = error.data.detail;
    } else if (!rawMessage && error?.detail) {
        rawMessage = error.detail;
    } else if (!rawMessage && error?.response?.data?.error?.message) {
        const sapError = error.response.data.error.message;
        rawMessage = sapError?.value || sapError || "";
    } else if (!rawMessage && error?.response?.data?.error) {
        rawMessage = typeof error.response.data.error === "string" ? error.response.data.error : JSON.stringify(error.response.data.error);
    } else if (!rawMessage && error?.response?.data?.Message) {
        rawMessage = error.response.data.Message;
    } else if (!rawMessage && error?.response?.data?.message) {
        rawMessage = error.response.data.message;
    } else if (!rawMessage && error?.response?.data?.title) {
        rawMessage = error.response.data.title;
    } else if (!rawMessage && error?.message) {
        rawMessage = error.message;
    }

    if (!rawMessage) {
        return "An unexpected error occurred";
    }

    const lower = rawMessage.toLowerCase();
    const purchaseItemBomMatch = rawMessage.match(/only a production bom or a template bom can be defined as a purchase item(?:\s*\[oitt\.code\])?\s*,?\s*'([^']+)'?/i);
    if (purchaseItemBomMatch) {
        const itemCode = purchaseItemBomMatch[1];
        return `${itemCode} is a Purchase Item. Sales BOM not allowed.`;    }
    if (lower.includes("invalid vat group") || lower.includes("vatgroup") || lower.includes("vat group")) {
        return "Invalid Tax Code / VAT Group selected. Please verify and select a valid Tax Code for all line items.";
    }
    if (lower.includes("cardcode") && (lower.includes("exist") || lower.includes("duplicate") || lower.includes("unique"))) {
        return "This Card Code already exists. Please choose a different Card Code.";
    }

    return rawMessage;
};
