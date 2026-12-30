type Item = { product_name: string; options?: { value: string }[] };

// The reason a buyer sees the options and not the SKU is because the SKU is a code for the seller.
export const itemName = ({ product_name, options }: Item) =>
  options?.length
    ? `${product_name} (${options.map((o) => o.value).join(', ')})`
    : product_name;
