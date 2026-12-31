import React, { useCallback, useEffect, useState } from "react";
import { enqueueSnackbar } from "notistack";
import BottomNav from "../components/shared/BottomNav";
import BackButton from "../components/shared/BackButton";
import { MdRestaurantMenu } from "react-icons/md";
import MenuContainer from "../components/menu/MenuContainer";
import CustomerInfo from "../components/menu/CustomerInfo";
import CartInfo from "../components/menu/CartInfo";
import Bill from "../components/menu/Bill";
import { useSelector } from "react-redux";
import { useAppDispatch } from "../redux/hooks";
import { addItems, removeAllItems, updateList } from "../redux/slices/cartSlice";
import { setCustomer, updateTable } from "../redux/slices/customerSlice";
import { useNavigate, useSearchParams } from "react-router-dom";
import { getOrderById } from "../https";
import type { RootState } from "../redux/store";
import type { Dish, DishVariant, Order } from "../types";

const Menu: React.FC = () => {
  const dispatch = useAppDispatch();
  const [searchParams] = useSearchParams();
  const orderId = searchParams.get("orderId");
  const navigate = useNavigate();
  // The order as loaded: the cart comes from it, and saving is checked against it.
  const [loadedOrder, setLoadedOrder] = useState<Order | null>(null);

  useEffect(() => {
    document.title = "POS | Menu";
    let ignore = false;
    setLoadedOrder(null);

    if (orderId) {
      getOrderById(orderId)
        .then((res) => {
          if (ignore) return;
          const orderData = res.data.data as Order;
          dispatch(
            setCustomer({
              name: orderData.customerDetails.name,
              phone: orderData.customerDetails.phone,
              guests: orderData.customerDetails.guests,
            })
          );
          if (orderData.table) {
            dispatch(
              updateTable({
                table: {
                  tableId: orderData.table._id,
                  tableNo: orderData.table.tableNo,
                },
              })
            );
          }
          dispatch(updateList(orderData.items));
          setLoadedOrder(orderData);
        })
        .catch((err) => {
          if (ignore) return;
          console.error("Failed to load order data:", err);
          enqueueSnackbar("Could not load the order.", { variant: "error" });
        });
    }

    return () => {
      ignore = true;
      dispatch(removeAllItems());
    };
  }, [dispatch, orderId]);

  const customerData = useSelector((state: RootState) => state.customer);

  const handleAddToCart = useCallback((dish: Dish, variant: DishVariant, qty: number) => {
    dispatch(addItems({
      id: `${dish._id}_${variant.size}`,
      name: dish.name,
      variantSize: variant.size,
      pricePerQuantity: variant.price,
      markedPricePerQuantity: variant.markedPrice,
      quantity: qty,
      price: variant.price * qty,
    }));
  }, [dispatch]);

  const handleAddCustom = useCallback((name: string, price: number) => {
    dispatch(addItems({
      id: `custom-${Date.now()}`,
      name,
      pricePerQuantity: price,
      quantity: 1,
    }));
  }, [dispatch]);

  return (
    <section className="bg-[#1f1f1f] flex gap-3 h-fit pb-20">
      <div className="flex-[3]">
        <div className="flex items-center justify-between px-10 py-4">
          <div className="flex items-center gap-4">
            <BackButton />
            <h1 className="text-[#f5f5f5] text-2xl font-bold tracking-wider">
              Menu
            </h1>
          </div>
          <div className="flex items-center justify-around gap-4">
            <div className="flex items-center gap-3 cursor-pointer">
              <MdRestaurantMenu className="text-[#f5f5f5] text-4xl" />
              <div className="flex flex-col items-start">
                <h1 className="text-md text-[#f5f5f5] font-semibold tracking-wide">
                  {customerData.customerName || "Customer Name"}
                </h1>
                <p className="text-xs text-[#ababab] font-medium">
                  Table : {customerData.table?.tableNo || "N/A"}
                </p>
              </div>
            </div>
          </div>
        </div>
        {/* Table 0 is the parcel counter, not a real table. */}
        {orderId && loadedOrder?.table && Number(loadedOrder.table.tableNo) !== 0 && (
          <div className="flex items-center gap-3 px-10 pb-3 text-sm text-[#ababab]">
            <span>Adding dishes? Send them from Quick Order so the kitchen gets a token.</span>
            <button
              onClick={() => navigate(`/quick-order?table=${loadedOrder.table!._id}`)}
              className="rounded-xl px-3 py-1.5 text-sm font-bold text-dhaba-accent bg-dhaba-accent/10"
            >
              Quick Order
            </button>
          </div>
        )}
        <MenuContainer onAddToCart={handleAddToCart} onAddCustom={handleAddCustom} />
      </div>
      <div className="flex-[1] bg-[#1a1a1a] mt-4 mr-3 h-[780px] rounded-lg pt-2 basis-[12%]">
        <CustomerInfo />
        <hr className="border-[#2a2a2a] border-t-2" />
        <CartInfo />
        <hr className="border-[#2a2a2a] border-t-2" />
        <Bill loadedOrder={loadedOrder} />
      </div>
      <BottomNav />
    </section>
  );
};

export default Menu;
