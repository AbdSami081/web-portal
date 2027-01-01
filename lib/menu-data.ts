export type MenuItem = {
    id: string;
    title: string;
    url: string;
    isMain?: boolean;
    iconName?: string;
    isActive?: boolean;
    objectCode?: string | number;
    isReporting?: boolean;
    allowFieldsAuth?: boolean;
    items?: MenuItem[];
};

export const SERVER_MENUS: MenuItem[] = [
    {
        id: "236b9ba5-7a7e-491f-a9d8-f26653eae468",
        title: "Dashboard",
        url: "/dashboard",
        isMain: true,
        iconName: "LayoutDashboardIcon",
    },
    {
        id: "d4b1e0ee-2db9-4915-9007-834d173a3da6",
        title: "Business Partner",
        url: "#",
        isMain: true,
        iconName: "Users",
        items: [
            {
                id: "f34ea5e6-41a9-438f-93ec-ef1faeab13b8",
                title: "BP Master Data",
                url: "/dashboard/BusinessPartner",
                objectCode: 2,
                isReporting: true,
                allowFieldsAuth: true,
            },
        ],
    },

    {
        id: "135e11d0-4f7a-4290-840c-102486b4bd78",
        title: "Sales",
        url: "/dashboard/sales",
        isMain: true,
        iconName: "BadgeDollarSign",
        items: [
            {
                id: "fd5f1fde-252f-486b-bfe8-115c2400dc86",
                title: "Sales Quotation",
                url: "/dashboard/sales/quotation/new",
                objectCode: 23,
                isReporting: true,
                allowFieldsAuth :true
            },
            {
                id: "b683b385-cdab-4677-90c0-94cdd22970d4",
                title: "Sales Order",
                url: "/dashboard/sales/order",
                objectCode: 17,
                isReporting: true,
                  allowFieldsAuth :true
            },
            {
                id: "267b80a3-f1d3-4cee-ba5a-fc58b341e018",
                title: "Delivery",
                url: "/dashboard/sales/delivery",
                objectCode: 15,
                isReporting: true,
                  allowFieldsAuth :true
            },
            {
                id: "f46c594d-61ca-487d-8e20-1f9b0372931d",
                title: "A/R Invoice",
                url: "/dashboard/sales/invoice",
                objectCode: 13,
                isReporting: true,
                  allowFieldsAuth :true
            },
            {
                id: "2e1c13a6-e359-4eb0-873a-24945aee78c1",
                title: "A/R Reserve Invoice",
                url: "/dashboard/sales/reserve-invoice/new",
                objectCode: 13,
                isReporting: true,
                  allowFieldsAuth :true
            },
            {
                id: "c8e1a2f4-7b39-4d82-9e51-2a6d4b8f01c3",
                title: "Sales Return Request",
                url: "/dashboard/sales/return_request",
                objectCode: 234000031,
                isReporting: true,
                  allowFieldsAuth :true
            },
            {
                id: "8e2b9c71-4a1f-4f8a-9b16-5d7e3a2b1c09",
                title: "Sales Return",
                url: "/dashboard/sales/return",
                objectCode: 16,
                isReporting: true,
                  allowFieldsAuth :true
            },
            {
                id: "e5a7b9c1-3d2f-4e8a-8c15-4a6b7c8d9e01",
                title: "A/R Down Payment Request",
                url: "/dashboard/sales/dp_request",
                objectCode: 204,
                isReporting: true,
                  allowFieldsAuth :true
            },
            {
                id: "d4f6a8b2-1c3e-4d7a-9b14-3e5a6b7c8d90",
                title: "A/R Down Payment Invoice",
                url: "/dashboard/sales/dp_invoice",
                objectCode: 203,
                isReporting: true,
                 allowFieldsAuth :true
            },
            {
                id: "7a9b1c3d-5e7f-4a8b-9c12-1d3e5f7a9b1c",
                title: "A/R Credit Memo",
                url: "/dashboard/sales/ar_creditmemo",
                objectCode: 14,
                isReporting: true,
                 allowFieldsAuth :true
            },
        ],
    },
    {
        id: "b7cf9fca-1d1d-4ce5-8ae6-09a7bafd13ce",
        title: "Purchase",
        url: "#",
        iconName: "ShoppingCart",
        isActive: true,
        items: [
            {
                id: "52195e8a-52f7-4186-b17d-74d2dcd5c4b4",
                title: "Purchase Request",
                url: "/dashboard/purchase/request/new",
                objectCode: 1470000113,
                isReporting: true,
                allowFieldsAuth :true
            },
            {
                id: "8a4b1eed-bb98-4ce2-ade2-63cf9f77ec37",
                title: "Purchase Quotation",
                url: "/dashboard/purchase/quotation/new",
                objectCode: 54,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "a234f19e-11e6-42b8-b982-76d987948bcd",
                title: "Purchase Order",
                url: "/dashboard/purchase/order/new",
                objectCode: 22,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "2294ad1e-c1fd-44c0-ad1e-e1320ca7c0e7",
                title: "Goods Receipt PO",
                url: "/dashboard/purchase/grpo/new",
                objectCode: 20,
                isReporting: true,
                allowFieldsAuth :true
            },
            {
                id: "e9abfe0b-c738-4942-a643-3e3ca2db5016",
                title: "A/P Invoice",
                url: "/dashboard/purchase/invoice/new",
                objectCode: 18,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "f2c8d7a4-5b61-4e9a-9c32-7d8e1f6a204b",
                title: "A/P Reserve Invoice",
                url: "/dashboard/purchase/reserve-invoice/new",
                objectCode: 18,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "a1dd9b32-38c1-4c1e-9672-298c6302833a",
                title: "A/P Credit Memo",
                url: "/dashboard/purchase/apcreditmemo",
                objectCode: 19,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "fc37b27e-b139-48da-8d1d-eff1563c104f",
                title: "A/P Down Payment Request",
                url: "/dashboard/purchase/apdownpaymentrequest",
                objectCode: 204,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "41cab34b-5457-43f6-b325-8c5daf395586",
                title: "A/P Down Payment Invoice",
                url: "/dashboard/purchase/apdownpaymentinvoice",
                objectCode: 204,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "aec23e2c-f38c-4864-9938-16ba3619c1a6",
                title: "Goods Return Request",
                url: "/dashboard/purchase/goodsreturnrequest",
                objectCode: 234000032,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "02256c89-56c0-40e6-bbd6-0be2d2bbd360",
                title: "Goods Return",
                url: "/dashboard/purchase/goodsreturn",
                objectCode: 21,
                isReporting: true,
                allowFieldsAuth: true,
            },
        ],
    },

    {
        id: "9ba8eab6-540c-4603-8dab-85b1641c8400",
        title: "Inventory",
        url: "#",
        iconName: "Package",
        isActive: true,
        items: [
            {
                id: "4a0874bf-e293-4d45-a464-8508588e7fdc",
                title: "Inventory Transfer Request",
                url: "/dashboard/inventory/transfer-request",
                objectCode: 1250000001,
                isReporting: true,
                 allowFieldsAuth :true
            },
            {
                id: "0cfd14b5-f714-4f56-b552-bca3b2fec8e6",
                title: "Inventory Transfer",
                url: "/dashboard/inventory/transfer",
                objectCode: 67,
                isReporting: true,
                 allowFieldsAuth :true
            },
            {
                id: "396e0217-175b-44d6-af6b-d735559f886e",
                title: "Good Issue",
                url: "/dashboard/inventory/Good_Issue",
                objectCode: 60,
                isReporting: true,
                 allowFieldsAuth :true
            },
            {
                id: "168d88c9-9aef-4402-a7fd-f6eb46f2dd48",
                title: "Good Receipt",
                url: "/dashboard/inventory/good_receipt",
                objectCode: 59,
                isReporting:true,
                allowFieldsAuth:true,
            },
            {
                id: "d159c928-1124-4a49-a9cb-fe3fc928b6e1",
                title: "Item Master Data",
                url: "/dashboard/inventory/item_master",
                objectCode: 4,
                isReporting: true,
            }
        ],
    },

    {
        id: "6e90c734-ab74-4dcb-9d08-66c3cc21123f",
        title: "Production",
        url: "#",
        iconName: "Factory",
        isActive: true,
        items: [
            {
                id: "8375af36-46bf-4dc3-9412-991e564e22da",
                title: "Bill of Materials",
                url: "/dashboard/production/bill-of-materials",
                objectCode: 66,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "0421fa1f-fd91-41e7-8444-bd2c35235911",
                title: "Production Order",
                url: "/dashboard/production/production-order",
                objectCode: 202,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "39dcf313-04a4-49df-943f-866483b30538",
                title: "Issue For Production",
                url: "/dashboard/production/issue-for-production",
                objectCode: 60,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "aba68f41-0e50-4624-9ae5-f917299ea8c6",
                title: "Receipt From Production",
                url: "/dashboard/production/receipt-from-production",
                objectCode: 59,
                isReporting: true,
                allowFieldsAuth: true,
            }
        ],
    },

    {
        id: "41d32b37-f60a-4f85-879b-9ef904695054",
        title: "Reporting",
        url: "#",
        iconName: "FileText",
        isActive: true,
        items: [
            {
                id: "e250a09e-1ea0-4640-8561-ea3fa2526b40",
                title: "Manage Reports",
                url: "#",
                items: [
                    {
                        id: "a67c4065-5bd6-426b-bb81-c339ddc4276b",
                        title: "Import Report",
                        url: "/dashboard/reports/upload",
                        
                    },
                    {
                        id: "3351796e-25ad-4bc1-8e47-28a47c19bceb",
                        title: "Update Report",
                        url: "/dashboard/reports/update",
                    }
                ],
            },
            {
                id: "278db848-0aa3-4dff-a8d3-dad1206c5b84",
                title: "Report Generate",
                url: "/dashboard/reports/generate",
            },
             {
                        id: "d3b333dc-99af-4c84-800b-ab8c35e64828",
                        title: "Document Drafts Report",
                        url: "/dashboard/reports/documentdrafts",
                    },
                    {
                        id: "a1b2c3d4-5e6f-4a7b-8c9d-0e1f2a3b4c5d",
                        title: "Open Items List",
                        url: "/dashboard/reports/open-items",
                        objectCode: 900001,
                        allowFieldsAuth: true,
                    },
        ],
    },

    {
        id: "debc3362-4bc4-4664-9726-a143aea26ec2",
        title: "Administration",
        url: "#",
        iconName: "Settings",
        isActive: true,
        items: [
            {
                id: "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
                title: "Module Access",
                url: "/dashboard/authorization",
            },
            {
                id: "7b157858-90e3-4295-9ea8-1412a7b6ea3e",
                title: "Report Access",
                url: "/dashboard/administration/report-access",
            },
            {
                id: "1ae254b9-2a1e-4799-a348-2bbc004bd0e9",
                title: "User Access Fields",
                url: "/dashboard/administration/fields-access",
            },
            {
                id: "74cf2d00-c5ce-465b-a34c-1135422a5909",
                title: "General Authorization",
                url: "/dashboard/administration/general-authorization",
            },
            {
                id: "67ac6341-a12b-4308-b974-003402d1cec5",
                title: "Query Manager",
                url: "/dashboard/administration/approval-template",
            },
            {
                id: "e7f8a9b0-c1d2-4e3f-8a9b-0c1d2e3f4a5b",
                title: "User-Defined Values",
                url: "/dashboard/administration/user-defined-fields",
            },
        ],
    },

    {
        id: "abc1b04f-8c6e-45f1-a0bf-8eec8b4aea8c",
        title: "Financials",
        url: "#",
        isMain: true,
        iconName: "Landmark",
        items: [
            {
                id: "410c0ebf-e0f5-4e8b-b532-9e600083689c",
                title: "Journal Entry",
                url: "/dashboard/Financials/JournalEntry",
                objectCode: 30,
                isReporting: true,
                allowFieldsAuth: true,
            },
            {
                id: "1c7a04ef-dfad-4855-91ea-882ef994fd9c",
                title: "Journal Voucher",
                url: "/dashboard/Financials/JournalVoucherEntry",
                objectCode: 28,
                isReporting: true,
                allowFieldsAuth: true,
            },
        ],
    },
    {
        id: "b8c9d0e1-f2a3-4b5c-9d0e-1f2a3b4c5d6e",
        title: "WP Approval Process",
        url: "#",
        isMain: true,
        iconName: "ShieldCheck",
        items: [
            {
                id: "c1d2e3f4-a5b6-4789-9012-3456789abcde",
                title: "Templates",
                url: "/dashboard/wp-approval-process/templates",
            },
            {
                id: "d2e3f4a5-b6c7-4890-a123-456789abcdef0",
                title: "Stages",
                url: "/dashboard/wp-approval-process/stages",
            },
        ],
    },
    {
        id: "a1b2c3d4-5e6f-4789-a012-3456789abc01",
        title: "UI Customization",
        url: "#",
        isMain: true,
        iconName: "LayoutTemplate",
        items: [
            {
                id: "b2c3d4e5-6f7a-4890-b123-456789abc012",
                title: "Templates",
                url: "/dashboard/ui-customization/templates",
            },
        ],
    },
    {
        id: "f3a4b5c6-d7e8-4901-b234-56789abcdef01",
        title: "Audit & Activity Logs",
        url: "#",
        isMain: true,
        iconName: "ScrollText",
        items: [
            {
                id: "a4b5c6d7-e8f9-4012-c345-6789abcdef012",
                title: "Login / Logout Activity",
                url: "/dashboard/audit-logs/login-activity",
            },
            {
                id: "b5c6d7e8-f9a0-4123-d456-789abcdef0123",
                title: "Authorization & Rights Change Log",
                url: "/dashboard/audit-logs/authorization-changes",
            },
            {
                id: "c6d7e8f9-a0b1-4234-e567-89abcdef01234",
                title: "Document Audit Trail",
                url: "/dashboard/audit-logs/document-trail",
            },
            {
                id: "d7e8f9a0-b1c2-4345-f678-9abcdef012345",
                title: "Approval Workflow Audit Trail",
                url: "/dashboard/audit-logs/approval-trail",
            },
            {
                id: "e8f9a0b1-c2d3-4456-0789-abcdef0123456",
                title: "Clickstream Log",
                url: "/dashboard/audit-logs/clickstream",
            },
            {
                id: "f9a0b1c2-d3e4-4567-1890-bcdef01234567",
                title: "Critical Incident Log",
                url: "/dashboard/audit-logs/critical-incidents",
            },
            {
                id: "a0b1c2d3-e4f5-4678-2901-cdef012345678",
                title: "Reporting Dashboard",
                url: "/dashboard/audit-logs/dashboard",
            },
        ],
    },
];

export const collectLeafItems = (items: MenuItem[]): MenuItem[] => {
    const leaves: MenuItem[] = [];
    const walk = (nodes: MenuItem[]) => {
        nodes.forEach((node) => {
            if (node.items && node.items.length > 0) {
                walk(node.items);
            } else {
                leaves.push(node);
            }
        });
    };
    walk(items);
    return leaves;
};

const objectCodeCounts = (() => {
    const counts = new Map<string, number>();
    collectLeafItems(SERVER_MENUS).forEach((item) => {
        if (item.objectCode === undefined || item.objectCode === null) return;
        const key = String(item.objectCode);
        counts.set(key, (counts.get(key) ?? 0) + 1);
    });
    return counts;
})();

export const resolveFieldAuthDocType = (item: MenuItem): string => {
    if (item.objectCode === undefined || item.objectCode === null) return item.id;
    const key = String(item.objectCode);
    return (objectCodeCounts.get(key) ?? 0) > 1 ? item.id : key;
};

export const filterMenusByAllowedModules = (
    menus: MenuItem[],
    allowedModules: string[] | undefined | null
): MenuItem[] => {
    if (!allowedModules || allowedModules.length === 0) return [];

    if (allowedModules.some((m) => m.toLowerCase() === "all")) {
        return menus;
    }

    const allowed = allowedModules.map((m) => m.toLowerCase());

    const filterRecursive = (items: MenuItem[]): MenuItem[] => {
        return items
            .map((item) => {
                const clone: MenuItem = { ...item };
                if (clone.items?.length) {
                    clone.items = filterRecursive(clone.items);
                }
                return clone;
            })
            .filter((item) => {
                if (item.id && allowed.includes(item.id.toLowerCase())) {
                    return true;
                }
                return !!item.items?.length;
            });
    };

    return filterRecursive(menus);
};

export const findMenuItemByPath = (pathname: string): MenuItem | undefined => {
    return collectLeafItems(SERVER_MENUS).find((item) => item.url === pathname);
};

export const isRouteAllowed = (
    route: string,
    allowedModules: string[] | undefined | null
): boolean => {
    if (!allowedModules || allowedModules.length === 0) return false;
    if (allowedModules.some((m) => m.toLowerCase() === "all")) return true;
    const item = findMenuItemByPath(route);
    if (!item) return false;
    return allowedModules.map((m) => m.toLowerCase()).includes(item.id.toLowerCase());
};