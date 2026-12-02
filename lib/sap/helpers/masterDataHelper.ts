import { useSalesDocument } from "@/stores/sales/useSalesDocument";

// priceListNum must be passed in by the caller (the selected customer's or vendor's
// PriceListNum) - this used to read useSalesDocument's customer unconditionally, which
// made every Purchase document price lookup silently default to 0 (it was reading the
// Sales store's customer, not the Purchase store's vendor).
export const getCustomerPrice = (Prices: any[], priceListNum?: number | null) => {
  if (priceListNum && Prices) {
    const priceList = Prices?.find(
      (p: any) => (p.PriceList || p.priceList) === priceListNum
    );

    if (priceList) {
      return (
        priceList.PriceAmount ||
        priceList.Price ||
        priceList.priceAmount ||
        0
      );
    }
  }
  return 0;
};

// create function for customer currency code with amount
export const setCurrencyCode = (amount: number) => {
  const { customer } = useSalesDocument.getState();
  if (customer) {
    return `${customer.Currency} ${amount}`;
  }
  return amount;
};
