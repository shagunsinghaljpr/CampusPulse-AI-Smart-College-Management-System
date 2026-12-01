import { useCallback, useEffect, useMemo, useState } from 'react';
import axios from 'axios';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Check,
  Clock3,
  Filter,
  MapPin,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  ShoppingCart,
  Star,
  Trash2,
  Utensils,
  WalletCards
} from 'lucide-react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import CampusAppFrame from '../components/CampusAppFrame';
import { useAuth } from '../context/AuthContext';

const API_BASE = import.meta.env.VITE_API_URL || '/api';
const FOOD_API = `${API_BASE}/food`;
const TABS = [
  ['home', 'Home'],
  ['explore', 'Explore food'],
  ['restaurants', 'Restaurants'],
  ['categories', 'Categories'],
  ['cart', 'Cart'],
  ['orders', 'My orders'],
  ['track', 'Order tracking'],
  ['addresses', 'My addresses'],
  ['offers', 'Offers']
];

function formatPrice(paise) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 ? 2 : 0
  }).format((paise || 0) / 100);
}

function getErrorMessage(error, fallback) {
  return error.response?.data?.message || fallback;
}

function FoodTabs({ section, cartCount, isAdmin }) {
  return (
    <nav className="food-hub-tabs" aria-label="Food Hub">
      {[...TABS, ...(isAdmin ? [['admin', 'Admin management']] : [])].map(([key, title]) => (
        <Link
          key={key}
          to={key === 'home' ? '/food-hub' : `/food-hub/${key}`}
          className={section === key ? 'active' : ''}
          aria-current={section === key ? 'page' : undefined}
        >
          {title}
          {key === 'cart' && <span className="food-tab-count">{cartCount}</span>}
        </Link>
      ))}
    </nav>
  );
}

function FoodCard({ item, onAdd, busy }) {
  return (
    <motion.article
      className="food-item-card"
      initial={{ opacity: 0, y: 12 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.15 }}
      whileHover={{ y: -3 }}
      transition={{ duration: 0.2 }}
    >
      <div className="food-item-image-wrap">
        <img src={item.image} alt={item.name} loading="lazy" decoding="async" />
        <span className={`food-diet-badge ${item.diet.toLowerCase().replace(/[^a-z]+/g, '-')}`}>
          {item.diet}
        </span>
      </div>
      <div className="food-item-content">
        <div className="food-item-meta">
          <span><Star size={14} fill="currentColor" /> {item.rating.toFixed(1)}</span>
          <span><Clock3 size={14} /> {item.prepMinutes} min</span>
        </div>
        <h3>{item.name}</h3>
        <p>{item.description}</p>
        <div className="food-item-bottom">
          <strong>{formatPrice(item.pricePaise)}</strong>
          <button type="button" className="food-add-button" disabled={busy} onClick={() => onAdd(item)}>
            <Plus size={16} /> {busy ? 'Adding…' : 'Add'}
          </button>
        </div>
      </div>
    </motion.article>
  );
}

function AddressForm({ onSave, saving }) {
  const [values, setValues] = useState({
    name: '',
    phone: '',
    addressLine1: '',
    addressLine2: '',
    city: '',
    state: '',
    postalCode: '',
    label: 'Hostel'
  });

  const update = (event) => {
    setValues((current) => ({ ...current, [event.target.name]: event.target.value }));
  };

  return (
    <form className="food-address-form" onSubmit={(event) => {
      event.preventDefault();
      onSave(values);
    }}>
      <label>
        Recipient name
        <input name="name" value={values.name} onChange={update} maxLength="100" required />
      </label>
      <label>
        Phone
        <input name="phone" type="tel" value={values.phone} onChange={update} maxLength="24" required />
      </label>
      <label className="food-address-wide">
        Address
        <input name="addressLine1" value={values.addressLine1} onChange={update} maxLength="180" required />
      </label>
      <label className="food-address-wide">
        Landmark / room (optional)
        <input name="addressLine2" value={values.addressLine2} onChange={update} maxLength="180" />
      </label>
      <label>
        City
        <input name="city" value={values.city} onChange={update} maxLength="80" required />
      </label>
      <label>
        State
        <input name="state" value={values.state} onChange={update} maxLength="80" required />
      </label>
      <label>
        Postal code
        <input name="postalCode" value={values.postalCode} onChange={update} maxLength="12" required />
      </label>
      <label>
        Address type
        <select name="label" value={values.label} onChange={update}>
          <option>Hostel</option>
          <option>Home</option>
          <option>Other</option>
        </select>
      </label>
      <button className="primary-btn small food-address-wide" type="submit" disabled={saving}>
        {saving ? 'Saving…' : 'Save address'}
      </button>
    </form>
  );
}

function OrderTimeline({ status }) {
  const completedIndex = status === 'Cancelled'
    ? -1
    : ['Order Placed', 'Order Confirmed', 'Preparing', 'Ready for Pickup', 'Out for Delivery', 'Delivered'].indexOf(status);

  if (status === 'Cancelled') {
    return <p className="food-order-cancelled">This order was cancelled.</p>;
  }

  return (
    <ol className="food-order-timeline" aria-label={`Order progress: ${status}`}>
      {['Order Placed', 'Order Confirmed', 'Preparing', 'Ready for Pickup', 'Out for Delivery', 'Delivered'].map((step, index) => (
        <li key={step} className={index <= completedIndex ? 'complete' : ''}>
          <span>{index < completedIndex ? <Check size={12} /> : index + 1}</span>
          <small>{step}</small>
        </li>
      ))}
    </ol>
  );
}

export default function FoodHubPage() {
  const { token, user } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const section = location.pathname.split('/')[2] || 'home';
  const [categories, setCategories] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [menu, setMenu] = useState([]);
  const [cart, setCart] = useState({ items: [], totals: {} });
  const [addresses, setAddresses] = useState([]);
  const [offers, setOffers] = useState([]);
  const [orders, setOrders] = useState([]);
  const [config, setConfig] = useState({ razorpayEnabled: false, cashOnDeliveryEnabled: false, sampleCatalog: false });
  const [filters, setFilters] = useState({
    q: '',
    category: '',
    restaurantId: '',
    diet: '',
    minPrice: '',
    maxPrice: '',
    minRating: '',
    sort: 'popular'
  });
  const [selectedAddressId, setSelectedAddressId] = useState('');
  const [instructions, setInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState('razorpay');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busyItem, setBusyItem] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [couponCode, setCouponCode] = useState('');

  const authConfig = useMemo(() => ({
    headers: { Authorization: `Bearer ${token}` }
  }), [token]);

  const loadCatalog = useCallback(async () => {
    const [categoryResponse, restaurantResponse, configResponse, offerResponse] = await Promise.all([
      axios.get(`${FOOD_API}/categories`, authConfig),
      axios.get(`${FOOD_API}/restaurants`, authConfig),
      axios.get(`${FOOD_API}/config`, authConfig),
      axios.get(`${FOOD_API}/offers`, authConfig)
    ]);
    setCategories(categoryResponse.data.data);
    setRestaurants(restaurantResponse.data.data);
    setConfig(configResponse.data.data);
    setPaymentMethod(configResponse.data.data.razorpayEnabled
      ? 'razorpay'
      : configResponse.data.data.cashOnDeliveryEnabled ? 'cod' : 'razorpay');
    setOffers(offerResponse.data.data);
  }, [authConfig]);

  const loadCart = useCallback(async () => {
    const response = await axios.get(`${FOOD_API}/cart`, authConfig);
    setCart(response.data.data);
  }, [authConfig]);

  const loadAddresses = useCallback(async () => {
    const response = await axios.get(`${FOOD_API}/addresses`, authConfig);
    setAddresses(response.data.data);
  }, [authConfig]);

  const loadOrders = useCallback(async () => {
    const response = await axios.get(`${FOOD_API}/orders`, authConfig);
    setOrders(response.data.data);
  }, [authConfig]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([loadCatalog(), loadCart(), loadAddresses()])
      .then(() => {
        if (active) setError('');
      })
      .catch((requestError) => {
        if (active) setError(getErrorMessage(requestError, 'Food Hub could not be loaded. Please try again.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadCatalog, loadCart, loadAddresses]);

  useEffect(() => {
    if (!['orders', 'track'].includes(section)) return;
    loadOrders().catch((requestError) => setError(getErrorMessage(requestError, 'Your orders could not be loaded.')));
  }, [section, loadOrders]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const params = Object.fromEntries(
        Object.entries(filters).filter(([, value]) => value !== '')
      );
      axios.get(`${FOOD_API}/items`, { ...authConfig, params })
        .then((response) => setMenu(response.data.data))
        .catch((requestError) => setError(getErrorMessage(requestError, 'Food items could not be loaded.')));
    }, 180);
    return () => window.clearTimeout(timer);
  }, [authConfig, filters]);

  const cartCount = cart.items.reduce((total, item) => total + item.quantity, 0);

  const addItem = async (item) => {
    setBusyItem(item.id);
    setError('');
    setNotice('');
    try {
      const response = await axios.post(`${FOOD_API}/cart/items`, {
        foodItemId: item.id,
        quantity: 1
      }, authConfig);
      setCart(response.data.data);
      setNotice(`${item.name} added to your cart.`);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'This item could not be added.'));
    } finally {
      setBusyItem('');
    }
  };

  const updateQuantity = async (item, quantity) => {
    setError('');
    try {
      const response = await axios.patch(
        `${FOOD_API}/cart/items/${encodeURIComponent(item.id)}`,
        { quantity },
        authConfig
      );
      setCart(response.data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Cart quantity could not be updated.'));
    }
  };

  const removeItem = async (item) => {
    setError('');
    try {
      const response = await axios.delete(
        `${FOOD_API}/cart/items/${encodeURIComponent(item.id)}`,
        authConfig
      );
      setCart(response.data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Cart item could not be removed.'));
    }
  };

  const applyCoupon = async (code = couponCode) => {
    setError('');
    setNotice('');
    try {
      const response = await axios.post(`${FOOD_API}/cart/coupon`, { code }, authConfig);
      setCart(response.data.data);
      setNotice(`Offer ${code.toUpperCase()} applied.`);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Offer could not be applied.'));
    }
  };

  const removeCoupon = async () => {
    try {
      const response = await axios.delete(`${FOOD_API}/cart/coupon`, authConfig);
      setCart(response.data.data);
      setNotice('Offer removed.');
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Offer could not be removed.'));
    }
  };

  const saveAddress = async (payload) => {
    setSaving(true);
    setError('');
    try {
      const response = await axios.post(`${FOOD_API}/addresses`, payload, authConfig);
      setAddresses((current) => [...current, response.data.data]);
      setSelectedAddressId(response.data.data.id);
      setNotice('Delivery address saved.');
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Address could not be saved.'));
    } finally {
      setSaving(false);
    }
  };

  const deleteAddress = async (address) => {
    setError('');
    try {
      await axios.delete(`${FOOD_API}/addresses/${encodeURIComponent(address.id)}`, authConfig);
      setAddresses((current) => current.filter((entry) => entry.id !== address.id));
      if (selectedAddressId === address.id) setSelectedAddressId('');
      setNotice('Address removed.');
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Address could not be removed.'));
    }
  };

  const openRazorpay = async (order, payment) => {
    if (!payment?.razorpayOrderId || !payment?.keyId) {
      setError('Razorpay checkout details are unavailable. The order remains unpaid.');
      return;
    }

    try {
      if (!window.Razorpay) {
        await new Promise((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://checkout.razorpay.com/v1/checkout.js';
          script.onload = resolve;
          script.onerror = () => reject(new Error('Razorpay Checkout could not be loaded.'));
          document.body.appendChild(script);
        });
      }
      const checkout = new window.Razorpay({
        key: payment.keyId,
        amount: order.totalPaise,
        currency: 'INR',
        name: 'Campus Food Hub',
        description: `Order ${order.orderNumber}`,
        order_id: payment.razorpayOrderId,
        prefill: { name: user?.name || '', email: user?.email || '' },
        theme: { color: '#5425A8' },
        handler: async (result) => {
          try {
            const response = await axios.post(`${FOOD_API}/payments/verify`, {
              orderId: order.id,
              razorpay_order_id: result.razorpay_order_id,
              razorpay_payment_id: result.razorpay_payment_id,
              razorpay_signature: result.razorpay_signature
            }, authConfig);
            if (response.data.data.paymentStatus !== 'paid') {
              setError('Payment is not captured yet. The order has not been marked paid.');
              return;
            }
            setNotice('Payment verified. Your order is confirmed.');
            await Promise.all([loadCart(), loadOrders()]);
            navigate('/food-hub/orders');
          } catch (requestError) {
            setError(getErrorMessage(requestError, 'Payment could not be verified. The order remains unpaid.'));
          }
        },
        modal: {
          ondismiss: () => setNotice('Checkout closed. The order remains unpaid until payment is verified.')
        }
      });
      checkout.on('payment.failed', (event) => {
        setError(event.error?.description || 'Payment failed. Your order has not been marked paid.');
      });
      checkout.open();
    } catch (loadError) {
      setError(loadError.message || 'Razorpay Checkout could not be loaded.');
    }
  };

  const placeOrder = async () => {
    if (!selectedAddressId) {
      setError('Choose a delivery address before placing your order.');
      return;
    }
    if (!window.crypto?.randomUUID) {
      setError('This browser cannot create a secure checkout request. Update your browser and retry.');
      return;
    }
    setSaving(true);
    setError('');
    setNotice('');
    try {
      const response = await axios.post(`${FOOD_API}/orders`, {
        addressId: selectedAddressId,
        instructions,
        paymentMethod
      }, {
        ...authConfig,
        headers: { ...authConfig.headers, 'Idempotency-Key': window.crypto.randomUUID() }
      });
      const { order, payment } = response.data.data;
      if (paymentMethod === 'cod') {
        setNotice(`Order ${order.orderNumber} placed. Payment is due at delivery.`);
        await Promise.all([loadCart(), loadOrders()]);
        navigate('/food-hub/orders');
      } else {
        await openRazorpay(order, payment);
      }
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Checkout could not be started.'));
    } finally {
      setSaving(false);
    }
  };

  const continuePayment = async (order) => {
    setError('');
    try {
      const response = await axios.get(`${FOOD_API}/orders/${encodeURIComponent(order.id)}/payment`, authConfig);
      await openRazorpay(order, response.data.data);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'Payment details could not be loaded.'));
    }
  };

  const cancelOrder = async (order) => {
    setError('');
    try {
      await axios.post(`${FOOD_API}/orders/${encodeURIComponent(order.id)}/cancel`, {}, authConfig);
      await loadOrders();
      setNotice(`${order.orderNumber} cancelled.`);
    } catch (requestError) {
      setError(getErrorMessage(requestError, 'This order could not be cancelled.'));
    }
  };

  const filteredCategory = (category) => setFilters((current) => ({ ...current, category }));

  const pageTitle = section === 'addresses' ? 'My delivery addresses'
    : section === 'orders' ? 'My orders'
      : section === 'track' ? 'Order tracking'
        : section === 'cart' ? 'Your cart'
          : section === 'restaurants' ? 'Campus restaurants'
            : section === 'offers' ? 'Food Hub offers'
              : section === 'categories' ? 'Explore categories'
                : 'Campus Food Hub';

  const activeOrders = orders.filter((order) => !['Delivered', 'Cancelled'].includes(order.status));

  const visibleMenu = menu;

  return (
    <CampusAppFrame currentPage={pageTitle}>
      <main className="container module-content food-hub-page">
        <header className="food-hub-hero">
          <div>
            <span className="eyebrow alt"><Utensils size={14} /> Campus dining & delivery</span>
            <h1>{pageTitle}</h1>
            <p>Discover campus meals, place an order, and follow its status from your account.</p>
          </div>
          <Link className="food-cart-shortcut" to="/food-hub/cart">
            <ShoppingCart size={18} />
            <span>Cart</span>
            <strong>{cartCount}</strong>
          </Link>
        </header>

        <FoodTabs section={section} cartCount={cartCount} isAdmin={user?.role === 'admin'} />

        {config.sampleCatalog && (
          <div className="food-sample-note" role="note">
            Sample development catalogue and prices. Restaurant availability and vendor fulfillment are not connected.
          </div>
        )}
        {error && <div className="food-message error" role="alert">{error}</div>}
        {notice && <div className="food-message success" role="status">{notice}</div>}
        {loading ? (
          <div className="food-loading" role="status">Loading Food Hub…</div>
        ) : (
          <>
            {(section === 'home' || section === 'explore' || section === 'categories') && (
              <>
                <section className="food-discovery-panel">
                  <div className="food-discovery-copy">
                    <span className="eyebrow">Good food, closer to class</span>
                    <h2>Find your next campus favourite.</h2>
                    <p>Search dishes, browse campus kitchens, and keep your cart ready for pickup or delivery.</p>
                    <Link to="/food-hub/explore" className="food-discovery-link">
                      Explore the menu <ArrowRight size={16} />
                    </Link>
                  </div>
                  <img src="/food/indian-meal.jpg" alt="" aria-hidden="true" />
                </section>

                <section className="food-category-section" aria-labelledby="food-category-heading">
                  <div className="food-section-heading">
                    <div>
                      <span className="eyebrow alt">Browse by taste</span>
                      <h2 id="food-category-heading">Popular categories</h2>
                    </div>
                    <Link to="/food-hub/categories">All categories <ArrowRight size={15} /></Link>
                  </div>
                  <div className="food-category-list">
                    {categories.slice(0, section === 'categories' ? categories.length : 12).map((category) => (
                      <button
                        key={category.id}
                        type="button"
                        className={filters.category === category.name ? 'active' : ''}
                        onClick={() => {
                          filteredCategory(category.name);
                          navigate('/food-hub/explore');
                        }}
                      >
                        <Utensils size={16} /> {category.name}
                      </button>
                    ))}
                  </div>
                </section>

                <section className="food-menu-section" aria-labelledby="food-menu-heading">
                  <div className="food-section-heading">
                    <div>
                      <span className="eyebrow alt">{section === 'home' ? 'Popular on campus' : 'Freshly listed'}</span>
                      <h2 id="food-menu-heading">{section === 'home' ? 'Student favourites' : 'Explore food'}</h2>
                    </div>
                    <Link to="/food-hub/explore">Open full menu <ArrowRight size={15} /></Link>
                  </div>
                  {section === 'explore' && (
                    <div className="food-filter-bar">
                      <label className="food-search">
                        <Search size={17} />
                        <input
                          value={filters.q}
                          onChange={(event) => setFilters((current) => ({ ...current, q: event.target.value }))}
                          placeholder="Search dishes or ingredients"
                          aria-label="Search food"
                        />
                      </label>
                      <label><Filter size={15} /><span className="sr-only">Category</span>
                        <select value={filters.category} onChange={(event) => setFilters((current) => ({ ...current, category: event.target.value }))}>
                          <option value="">All categories</option>
                          {categories.map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}
                        </select>
                      </label>
                      <label><span className="sr-only">Restaurant</span>
                        <select value={filters.restaurantId} onChange={(event) => setFilters((current) => ({ ...current, restaurantId: event.target.value }))}>
                          <option value="">All restaurants</option>
                          {restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}
                        </select>
                      </label>
                      <label><span className="sr-only">Diet preference</span>
                        <select value={filters.diet} onChange={(event) => setFilters((current) => ({ ...current, diet: event.target.value }))}>
                          <option value="">Any diet</option>
                          <option value="Veg">Vegetarian</option>
                          <option value="Vegan">Vegan</option>
                          <option value="Egg">Egg</option>
                          <option value="Non-Veg">Non-vegetarian</option>
                        </select>
                      </label>
                      <label><span className="sr-only">Minimum price in rupees</span>
                        <input type="number" min="0" placeholder="Min ₹" value={filters.minPrice} onChange={(event) => setFilters((current) => ({ ...current, minPrice: event.target.value }))} />
                      </label>
                      <label><span className="sr-only">Maximum price in rupees</span>
                        <input type="number" min="0" placeholder="Max ₹" value={filters.maxPrice} onChange={(event) => setFilters((current) => ({ ...current, maxPrice: event.target.value }))} />
                      </label>
                      <label><span className="sr-only">Minimum rating</span>
                        <select value={filters.minRating} onChange={(event) => setFilters((current) => ({ ...current, minRating: event.target.value }))}>
                          <option value="">Any rating</option>
                          <option value="4">4+ stars</option>
                          <option value="4.5">4.5+ stars</option>
                        </select>
                      </label>
                      <label><span className="sr-only">Sort menu</span>
                        <select value={filters.sort} onChange={(event) => setFilters((current) => ({ ...current, sort: event.target.value }))}>
                          <option value="popular">Most popular</option>
                          <option value="rating">Top rated</option>
                          <option value="price-low">Price: low to high</option>
                          <option value="price-high">Price: high to low</option>
                        </select>
                      </label>
                    </div>
                  )}
                  {visibleMenu.length ? (
                    <div className="food-item-grid">
                      {(section === 'home' ? visibleMenu.slice(0, 8) : visibleMenu).map((item) => (
                        <FoodCard key={item.id} item={item} onAdd={addItem} busy={busyItem === item.id} />
                      ))}
                    </div>
                  ) : (
                    <div className="food-empty-state">
                      <ShoppingBag size={24} />
                      <strong>No matching dishes yet</strong>
                      <span>Try a different search or filter.</span>
                    </div>
                  )}
                </section>
              </>
            )}

            {section === 'restaurants' && (
              <section className="food-restaurant-grid" aria-label="Campus restaurants">
                {restaurants.map((restaurant) => (
                  <article className="food-restaurant-card" key={restaurant.id}>
                    <img src={restaurant.image} alt="" loading="lazy" />
                    <div className="food-restaurant-copy">
                      <div className="food-item-meta">
                        <span><Star size={14} fill="currentColor" /> {restaurant.rating.toFixed(1)}</span>
                        <span><Clock3 size={14} /> {restaurant.deliveryMinutes} min</span>
                      </div>
                      <h2>{restaurant.name}</h2>
                      <p>{restaurant.cuisine}</p>
                      <span className={restaurant.isOpen ? 'food-open-label' : 'food-closed-label'}>
                        {restaurant.isOpen ? 'Open now' : 'Currently closed'}
                      </span>
                      <small>Delivery {formatPrice(restaurant.deliveryFeePaise)} · Minimum {formatPrice(restaurant.minimumOrderPaise)}</small>
                      <button type="button" className="secondary-btn small" onClick={() => {
                        setFilters((current) => ({ ...current, restaurantId: restaurant.id }));
                        navigate('/food-hub/explore');
                      }}>
                        View menu <ArrowRight size={14} />
                      </button>
                    </div>
                  </article>
                ))}
                {!restaurants.length && <div className="food-empty-state">No restaurants are currently accepting orders.</div>}
              </section>
            )}

            {section === 'cart' && (
              <section className="food-cart-layout">
                <div className="food-cart-items panel-card">
                  <div className="food-section-heading">
                    <div><span className="eyebrow alt">Review your order</span><h2>{cartCount} items</h2></div>
                    <Link to="/food-hub/explore">Continue exploring</Link>
                  </div>
                  {cart.items.length ? cart.items.map((item) => (
                    <article className="food-cart-line" key={item.id}>
                      <img src={item.image} alt="" />
                      <div className="food-cart-line-info">
                        <strong>{item.name}</strong>
                        <span>{formatPrice(item.pricePaise)} each</span>
                      </div>
                      <div className="food-quantity-control" aria-label={`Quantity for ${item.name}`}>
                        <button type="button" aria-label={`Decrease ${item.name}`} disabled={item.quantity <= 1} onClick={() => updateQuantity(item, item.quantity - 1)}><Minus size={14} /></button>
                        <span>{item.quantity}</span>
                        <button type="button" aria-label={`Increase ${item.name}`} disabled={item.quantity >= 20} onClick={() => updateQuantity(item, item.quantity + 1)}><Plus size={14} /></button>
                      </div>
                      <strong className="food-line-total">{formatPrice(item.lineTotalPaise)}</strong>
                      <button type="button" className="food-remove-button" aria-label={`Remove ${item.name}`} onClick={() => removeItem(item)}><Trash2 size={16} /></button>
                    </article>
                  )) : (
                    <div className="food-empty-state">
                      <ShoppingCart size={24} />
                      <strong>Your cart is empty</strong>
                      <Link to="/food-hub/explore">Browse the menu</Link>
                    </div>
                  )}
                  {cart.restaurant && <p className="food-cart-restaurant"><MapPin size={15} /> Ordering from {cart.restaurant.name}</p>}
                </div>

                <aside className="food-checkout-card panel-card">
                  <h2>Order summary</h2>
                  <label className="food-coupon-field">
                    <span>Offer code</span>
                    <div>
                      <input value={couponCode} onChange={(event) => setCouponCode(event.target.value)} placeholder="Enter code" maxLength="32" />
                      {cart.coupon ? (
                        <button type="button" onClick={removeCoupon}>Remove</button>
                      ) : (
                        <button type="button" onClick={() => applyCoupon()}>Apply</button>
                      )}
                    </div>
                  </label>
                  <dl className="food-totals">
                    <div><dt>Subtotal</dt><dd>{formatPrice(cart.totals.subtotalPaise)}</dd></div>
                    {cart.totals.discountPaise > 0 && <div><dt>Discount</dt><dd>−{formatPrice(cart.totals.discountPaise)}</dd></div>}
                    <div><dt>Tax</dt><dd>{formatPrice(cart.totals.taxPaise)}</dd></div>
                    <div><dt>Delivery</dt><dd>{cart.totals.deliveryFeePaise ? formatPrice(cart.totals.deliveryFeePaise) : 'Free'}</dd></div>
                    <div className="food-total-row"><dt>Total</dt><dd>{formatPrice(cart.totals.totalPaise)}</dd></div>
                  </dl>
                  <label className="food-form-label">
                    Delivery address
                    <select value={selectedAddressId} onChange={(event) => setSelectedAddressId(event.target.value)} required>
                      <option value="">Choose an address</option>
                      {addresses.map((address) => (
                        <option key={address.id} value={address.id}>
                          {address.label} · {address.addressLine1}, {address.city}
                        </option>
                      ))}
                    </select>
                  </label>
                  {!addresses.length && <Link className="food-address-prompt" to="/food-hub/addresses">Add your first delivery address</Link>}
                  <label className="food-form-label">
                    Delivery instructions
                    <textarea value={instructions} maxLength="400" onChange={(event) => setInstructions(event.target.value)} placeholder="Hostel gate, room, or pickup note (optional)" rows="3" />
                  </label>
                  <fieldset className="food-payment-options">
                    <legend>Payment method</legend>
                    {config.razorpayEnabled && (
                      <label><input type="radio" name="food-payment" value="razorpay" checked={paymentMethod === 'razorpay'} onChange={() => setPaymentMethod('razorpay')} /><WalletCards size={16} /> Razorpay · UPI, cards & more</label>
                    )}
                    {config.cashOnDeliveryEnabled && (
                      <label><input type="radio" name="food-payment" value="cod" checked={paymentMethod === 'cod'} onChange={() => setPaymentMethod('cod')} /><ShoppingBag size={16} /> Cash on delivery</label>
                    )}
                    {!config.razorpayEnabled && !config.cashOnDeliveryEnabled && (
                      <p>Checkout is unavailable until an administrator configures a real payment method.</p>
                    )}
                  </fieldset>
                  <button
                    className="primary-btn wide food-place-order"
                    type="button"
                    disabled={saving || !cart.items.length || (!config.razorpayEnabled && !config.cashOnDeliveryEnabled)}
                    onClick={placeOrder}
                  >
                    {saving ? 'Starting secure checkout…' : `Continue · ${formatPrice(cart.totals.totalPaise)}`}
                  </button>
                  <small className="food-payment-note">Totals are recalculated by the server. Online orders are not marked paid until provider verification succeeds.</small>
                </aside>
              </section>
            )}

            {section === 'addresses' && (
              <section className="food-address-layout">
                <div className="panel-card">
                  <div className="food-section-heading"><div><span className="eyebrow alt">Where should we deliver?</span><h2>Saved addresses</h2></div></div>
                  {addresses.length ? addresses.map((address) => (
                    <article className="food-address-card" key={address.id}>
                      <div><span>{address.label}</span><strong>{address.name} · {address.phone}</strong><p>{address.addressLine1}{address.addressLine2 ? `, ${address.addressLine2}` : ''}, {address.city}, {address.state} {address.postalCode}</p></div>
                      <button type="button" className="food-remove-button" aria-label={`Remove ${address.label} address`} onClick={() => deleteAddress(address)}><Trash2 size={16} /></button>
                    </article>
                  )) : <p className="food-muted">No delivery address saved yet.</p>}
                </div>
                <div className="panel-card"><h2>Add an address</h2><AddressForm onSave={saveAddress} saving={saving} /></div>
              </section>
            )}

            {section === 'orders' && (
              <section className="food-orders-list">
                {orders.map((order) => (
                  <article className="food-order-card panel-card" key={order.id}>
                    <header>
                      <div><span className="eyebrow alt">{order.orderNumber}</span><h2>{order.restaurantName}</h2><p>{new Date(order.createdAt).toLocaleString()}</p></div>
                      <div className="food-order-price"><strong>{formatPrice(order.totalPaise)}</strong><span>{order.paymentStatus.toUpperCase()}</span></div>
                    </header>
                    <p>{order.items.map((item) => `${item.quantity} × ${item.name}`).join(' · ')}</p>
                    <OrderTimeline status={order.status} />
                    <div className="food-order-actions">
                      <span className="food-order-status">{order.status}</span>
                      {order.paymentMethod === 'razorpay' && order.paymentStatus !== 'paid' && order.status !== 'Cancelled' && (
                        <button type="button" className="secondary-btn small" onClick={() => continuePayment(order)}>Continue payment</button>
                      )}
                      {order.paymentMethod === 'cod' && ['Order Placed', 'Order Confirmed'].includes(order.status) && (
                        <button type="button" className="secondary-btn small" onClick={() => cancelOrder(order)}>Cancel order</button>
                      )}
                    </div>
                  </article>
                ))}
                {!orders.length && <div className="food-empty-state"><ShoppingBag size={24} /><strong>No orders yet</strong><Link to="/food-hub/explore">Find something to eat</Link></div>}
              </section>
            )}

            {section === 'track' && (
              <section className="food-orders-list">
                {activeOrders.map((order) => (
                  <article className="food-order-card panel-card" key={order.id}>
                    <header>
                      <div><span className="eyebrow alt">{order.orderNumber}</span><h2>{order.restaurantName}</h2></div>
                      <strong>{order.status}</strong>
                    </header>
                    <p>Estimated time: about {order.estimatedDeliveryMinutes} minutes</p>
                    <OrderTimeline status={order.status} />
                  </article>
                ))}
                {!activeOrders.length && <div className="food-empty-state"><Clock3 size={24} /><strong>No active orders to track</strong><Link to="/food-hub/explore">Browse the menu</Link></div>}
              </section>
            )}

            {section === 'offers' && (
              <section className="food-offers-grid">
                {offers.map((offer) => (
                  <article className="food-offer-card" key={offer.id}>
                    <span className="food-offer-label">Campus offer</span>
                    <h2>{offer.code}</h2>
                    <p>{offer.description}</p>
                    <small>Minimum order {formatPrice(offer.minimumOrderPaise || 0)}</small>
                    <button type="button" className="secondary-btn small" onClick={() => {
                      setCouponCode(offer.code);
                      navigate('/food-hub/cart');
                    }}>Use offer <ArrowRight size={14} /></button>
                  </article>
                ))}
                {!offers.length && <div className="food-empty-state">No active offers right now.</div>}
              </section>
            )}
          </>
        )}
      </main>
    </CampusAppFrame>
  );
}
