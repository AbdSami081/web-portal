export const getSapErrorMessage = (error: any): string => {
    let rawMessage = "";

    const data = error?.response?.data ?? error?.data;
    if (data?.errors) {
        const validationMessages = Object.entries(data.errors)
            .flatMap(([field, messages]) =>
                (Array.isArray(messages) ? messages : [messages])
                    .map((message) => `${field}: ${String(message)}`)
            );
        if (validationMessages.length) {
            rawMessage = validationMessages.join("; ");
        }
    } else if (error?.response?.data?.detail) {
        rawMessage = error.response.data.detail;
    } else if (error?.data?.detail) {
        rawMessage = error.data.detail;
    } else if (error?.detail) {
        rawMessage = error.detail;
    } else if (error?.response?.data?.error?.message) {
        const sapError = error.response.data.error.message;
        rawMessage = sapError?.value || sapError || "";
    } else if (error?.response?.data?.error) {
        rawMessage = typeof error.response.data.error === "string" ? error.response.data.error : JSON.stringify(error.response.data.error);
    } else if (error?.response?.data?.message) {
        rawMessage = error.response.data.message;
    } else if (error?.response?.data?.title) {
        rawMessage = error.response.data.title;
    } else if (error?.message) {
        rawMessage = error.message;
    }

    if (!rawMessage) {
        return "An unexpected error occurred";
    }

    const lower = rawMessage.toLowerCase();
    if (lower.includes("invalid vat group") || lower.includes("vatgroup") || lower.includes("vat group")) {
        return "Invalid Tax Code / VAT Group selected. Please verify and select a valid Tax Code for all line items.";
    }
    if (lower.includes("cardcode") && (lower.includes("exist") || lower.includes("duplicate") || lower.includes("unique"))) {
        return "This Card Code already exists. Please choose a different Card Code.";
    }

    return rawMessage;
};