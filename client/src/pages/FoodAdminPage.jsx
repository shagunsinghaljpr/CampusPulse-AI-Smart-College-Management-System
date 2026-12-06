import { useCallback, useEffect, useState } from 'react';
import { api } from '../api';
import {
  ArrowLeft,
  ChartNoAxesColumnIncreasing,
  CircleDollarSign,
  ClipboardList,
  Plus,
  ShoppingBag,
  Store,
  Tag,
  Trash2,
  Utensils
} from 'lucide-react';
import { Link } from 'react-router-dom';
import CampusAppFrame from '../components/CampusAppFrame';
import { useAuth } from '../context/AuthContext';

const FOOD_API = '/food';
const STATUS_OPTIONS = [
  'Order Placed',
  'Order Confirmed',
  'Preparing',
  'Ready for Pickup',
  'Out for Delivery',
  'Delivered',
  'Cancelled'
];

const emptyItem = {
  name: '',
  restaurantId: '',
  category: '',
  description: '',
  ingredients: '',
  priceRupees: '',
  diet: 'Veg',
  prepMinutes: '15',
  isAvailable: 'true'
};

const emptyRestaurant = {
  name: '',
  cuisine: '',
  description: '',
  image: '/food/indian-meal.jpg',
  minimumOrderRupees: '100',
  deliveryFeeRupees: '20',
  freeDeliveryAboveRupees: '500',
  deliveryMinutes: '25'
};

function price(paise = 0) {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: paise % 100 ? 2 : 0
  }).format(paise / 100);
}

function errorText(error) {
  return error.response?.data?.message || 'The change could not be saved.';
}

function paymentStatusLabel(status) {
  if (status === 'paid') return 'Successful';
  return status ? `${status[0].toUpperCase()}${status.slice(1)}` : 'Unknown';
}

function paymentMethodLabel(method) {
  return ({
    demo_upi: 'Demo UPI',
    demo_card: 'Demo Card',
    demo_netbanking: 'Demo Net Banking'
  })[method] || 'Previous payment method';
}

export default function FoodAdminPage() {
  const { token } = useAuth();
  const headers = { Authorization: `Bearer ${token}` };
  const [section, setSection] = useState('items');
  const [items, setItems] = useState([]);
  const [restaurants, setRestaurants] = useState([]);
  const [categories, setCategories] = useState([]);
  const [coupons, setCoupons] = useState([]);
  const [orders, setOrders] = useState([]);
  const [analytics, setAnalytics] = useState({});
  const [itemForm, setItemForm] = useState(emptyItem);
  const [restaurantForm, setRestaurantForm] = useState(emptyRestaurant);
  const [editingRestaurantId, setEditingRestaurantId] = useState('');
  const [couponForm, setCouponForm] = useState({
    code: '',
    description: '',
    discountType: 'percent',
    discountValue: '10',
    minimumOrderRupees: '200',
    maxDiscountRupees: '100',
    active: 'true'
  });
  const [editingItemId, setEditingItemId] = useState('');
  const [categoryNames, setCategoryNames] = useState({});
  const [itemImage, setItemImage] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const loadAdminData = useCallback(async () => {
    const [itemResponse, restaurantResponse, categoryResponse, couponResponse, orderResponse, analyticsResponse] = await Promise.all([
      api.get(`${FOOD_API}/admin/items`, { headers }),
      api.get(`${FOOD_API}/admin/restaurants`, { headers }),
      api.get(`${FOOD_API}/admin/categories`, { headers }),
      api.get(`${FOOD_API}/admin/coupons`, { headers }),
      api.get(`${FOOD_API}/admin/orders`, { headers }),
      api.get(`${FOOD_API}/admin/analytics`, { headers })
    ]);
    setItems(itemResponse.data.data);
    setRestaurants(restaurantResponse.data.data);
    setCategories(categoryResponse.data.data);
    setCoupons(couponResponse.data.data);
    setOrders(orderResponse.data.data);
    setAnalytics(analyticsResponse.data.data);
  }, [token]);

  useEffect(() => {
    let active = true;
    loadAdminData()
      .then(() => { if (active) setError(''); })
      .catch((requestError) => { if (active) setError(errorText(requestError)); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [loadAdminData]);

  const refresh = async (message) => {
    setError('');
    await loadAdminData();
    setNotice(message);
  };

  const submitItem = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    const formData = new FormData();
    Object.entries(itemForm).forEach(([key, value]) => formData.append(key, value));
    if (itemImage) formData.append('image', itemImage);
    try {
      if (editingItemId) {
        await api.patch(`${FOOD_API}/admin/items/${encodeURIComponent(editingItemId)}`, formData, { headers });
        setEditingItemId('');
      } else {
        await api.post(`${FOOD_API}/admin/items`, formData, { headers });
      }
      setItemForm(emptyItem);
      setItemImage(null);
      await refresh(editingItemId ? 'Food item updated.' : 'Food item added.');
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setSaving(false);
    }
  };

  const editItem = (item) => {
    setEditingItemId(item.id);
    setItemForm({
      name: item.name,
      restaurantId: item.restaurantId,
      category: item.category,
      description: item.description,
      ingredients: item.ingredients.join(', '),
      priceRupees: (item.pricePaise / 100).toFixed(2),
      diet: item.diet,
      prepMinutes: String(item.prepMinutes),
      isAvailable: String(item.isAvailable)
    });
    setItemImage(null);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const toggleItemAvailability = async (item) => {
    try {
      await api.patch(`${FOOD_API}/admin/items/${encodeURIComponent(item.id)}`, {
        isAvailable: !item.isAvailable
      }, { headers });
      await refresh(`${item.name} availability updated.`);
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const deleteItem = async (item) => {
    try {
      await api.delete(`${FOOD_API}/admin/items/${encodeURIComponent(item.id)}`, { headers });
      await refresh('Food item removed.');
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const submitRestaurant = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editingRestaurantId) {
        await api.patch(`${FOOD_API}/admin/restaurants/${encodeURIComponent(editingRestaurantId)}`, restaurantForm, { headers });
      } else {
        await api.post(`${FOOD_API}/admin/restaurants`, restaurantForm, { headers });
      }
      setRestaurantForm(emptyRestaurant);
      setEditingRestaurantId('');
      await refresh(editingRestaurantId ? 'Restaurant updated.' : 'Restaurant added.');
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setSaving(false);
    }
  };

  const toggleRestaurant = async (restaurant) => {
    try {
      await api.patch(`${FOOD_API}/admin/restaurants/${encodeURIComponent(restaurant.id)}`, {
        isOpen: !restaurant.isOpen
      }, { headers });
      await refresh(`${restaurant.name} status updated.`);
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const editRestaurant = (restaurant) => {
    setEditingRestaurantId(restaurant.id);
    setRestaurantForm({
      name: restaurant.name,
      cuisine: restaurant.cuisine,
      description: restaurant.description,
      image: restaurant.image,
      minimumOrderRupees: (restaurant.minimumOrderPaise / 100).toFixed(2),
      deliveryFeeRupees: (restaurant.deliveryFeePaise / 100).toFixed(2),
      freeDeliveryAboveRupees: (restaurant.freeDeliveryAbovePaise / 100).toFixed(2),
      deliveryMinutes: String(restaurant.deliveryMinutes)
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const deleteRestaurant = async (restaurant) => {
    try {
      await api.delete(`${FOOD_API}/admin/restaurants/${encodeURIComponent(restaurant.id)}`, { headers });
      await refresh('Restaurant removed.');
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const submitCategory = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    try {
      await api.post(`${FOOD_API}/admin/categories`, { name: formData.get('name') }, { headers });
      form.reset();
      await refresh('Category added.');
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const toggleCategory = async (category) => {
    try {
      await api.patch(`${FOOD_API}/admin/categories/${encodeURIComponent(category.id)}`, {
        active: !category.active
      }, { headers });
      await refresh(`${category.name} visibility updated.`);
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const renameCategory = async (category) => {
    const name = String(categoryNames[category.id] ?? category.name).trim();
    if (!name || name === category.name) return;
    try {
      await api.patch(`${FOOD_API}/admin/categories/${encodeURIComponent(category.id)}`, { name }, { headers });
      setCategoryNames((current) => ({ ...current, [category.id]: name }));
      await refresh('Category renamed.');
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const deleteCategory = async (category) => {
    try {
      await api.delete(`${FOOD_API}/admin/categories/${encodeURIComponent(category.id)}`, { headers });
      await refresh('Category removed.');
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const submitCoupon = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post(`${FOOD_API}/admin/coupons`, couponForm, { headers });
      setCouponForm({
        code: '',
        description: '',
        discountType: 'percent',
        discountValue: '10',
        minimumOrderRupees: '200',
        maxDiscountRupees: '100',
        active: 'true'
      });
      await refresh('Coupon created.');
    } catch (requestError) {
      setError(errorText(requestError));
    } finally {
      setSaving(false);
    }
  };

  const toggleCoupon = async (coupon) => {
    try {
      await api.patch(`${FOOD_API}/admin/coupons/${encodeURIComponent(coupon.id)}`, {
        active: !coupon.active
      }, { headers });
      await refresh(`${coupon.code} status updated.`);
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const deleteCoupon = async (coupon) => {
    try {
      await api.delete(`${FOOD_API}/admin/coupons/${encodeURIComponent(coupon.id)}`, { headers });
      await refresh('Coupon removed.');
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const updateOrder = async (order, status) => {
    try {
      await api.patch(`${FOOD_API}/admin/orders/${encodeURIComponent(order.id)}/status`, { status }, { headers });
      await refresh(`${order.orderNumber} updated to ${status}.`);
    } catch (requestError) {
      setError(errorText(requestError));
    }
  };

  const tabs = [
    ['items', 'Food items', Utensils],
    ['restaurants', 'Restaurants', Store],
    ['categories', 'Categories', ClipboardList],
    ['coupons', 'Coupons', Tag],
    ['orders', 'Orders', ShoppingBag]
  ];

  return (
    <CampusAppFrame currentPage="Food Hub Admin">
      <main className="container module-content food-admin-page">
        <header className="food-admin-heading">
          <div>
            <span className="eyebrow alt"><ChartNoAxesColumnIncreasing size={14} /> Food Hub administration</span>
            <h1>Manage campus food ordering</h1>
            <p>Changes are saved through the authenticated CampusPulse API.</p>
          </div>
          <Link className="secondary-btn small" to="/food-hub"><ArrowLeft size={15} /> Back to Food Hub</Link>
        </header>

        {error && <div className="food-message error" role="alert">{error}</div>}
        {notice && <div className="food-message success" role="status">{notice}</div>}

        <section className="food-admin-stats" aria-label="Food sales summary">
          <article><span><ClipboardList size={17} /> Orders</span><strong>{analytics.orders || 0}</strong></article>
          <article><span><CircleDollarSign size={17} /> Successful demo sales</span><strong>{price(analytics.grossSalesPaise || 0)}</strong></article>
          <article><span><ChartNoAxesColumnIncreasing size={17} /> Pending</span><strong>{analytics.pendingOrders || 0}</strong></article>
        </section>

        <nav className="food-admin-tabs" aria-label="Food management sections">
          {tabs.map(([key, title, Icon]) => (
            <button type="button" key={key} className={section === key ? 'active' : ''} onClick={() => setSection(key)}>
              <Icon size={16} /> {title}
            </button>
          ))}
        </nav>

        {loading ? <div className="food-loading" role="status">Loading management data…</div> : (
          <>
            {section === 'items' && (
              <section className="food-admin-section">
                <form className="food-admin-form panel-card" onSubmit={submitItem}>
                  <h2>{editingItemId ? 'Edit food item' : 'Add food item'}</h2>
                  <div className="food-admin-form-grid">
                    <label>Food name<input value={itemForm.name} onChange={(event) => setItemForm({ ...itemForm, name: event.target.value })} maxLength="120" required /></label>
                    <label>Restaurant<select value={itemForm.restaurantId} onChange={(event) => setItemForm({ ...itemForm, restaurantId: event.target.value })} required><option value="">Choose restaurant</option>{restaurants.map((restaurant) => <option key={restaurant.id} value={restaurant.id}>{restaurant.name}</option>)}</select></label>
                    <label>Category<select value={itemForm.category} onChange={(event) => setItemForm({ ...itemForm, category: event.target.value })} required><option value="">Choose category</option>{categories.filter((category) => category.active).map((category) => <option key={category.id} value={category.name}>{category.name}</option>)}</select></label>
                    <label>Price (₹)<input type="number" step="0.01" min="0.01" max="100000" value={itemForm.priceRupees} onChange={(event) => setItemForm({ ...itemForm, priceRupees: event.target.value })} required /></label>
                    <label>Diet<select value={itemForm.diet} onChange={(event) => setItemForm({ ...itemForm, diet: event.target.value })}><option>Veg</option><option>Vegan</option><option>Egg</option><option>Non-Veg</option></select></label>
                    <label>Preparation minutes<input type="number" min="1" max="240" value={itemForm.prepMinutes} onChange={(event) => setItemForm({ ...itemForm, prepMinutes: event.target.value })} required /></label>
                    <label className="food-admin-wide">Description<input value={itemForm.description} onChange={(event) => setItemForm({ ...itemForm, description: event.target.value })} maxLength="500" required /></label>
                    <label className="food-admin-wide">Ingredients (comma-separated)<input value={itemForm.ingredients} onChange={(event) => setItemForm({ ...itemForm, ingredients: event.target.value })} maxLength="500" /></label>
                    <label className="food-admin-wide">Food image (JPEG, PNG, WebP; max 5 MB)<input type="file" accept="image/jpeg,image/png,image/webp" onChange={(event) => setItemImage(event.target.files?.[0] || null)} required={!editingItemId} /></label>
                    <label className="food-admin-checkbox"><input type="checkbox" checked={itemForm.isAvailable === 'true'} onChange={(event) => setItemForm({ ...itemForm, isAvailable: String(event.target.checked) })} /> Available to order</label>
                  </div>
                  <div className="food-admin-form-actions">
                    <button className="primary-btn small" type="submit" disabled={saving}><Plus size={15} /> {saving ? 'Saving…' : editingItemId ? 'Save changes' : 'Add food item'}</button>
                    {editingItemId && <button className="secondary-btn small" type="button" onClick={() => { setEditingItemId(''); setItemForm(emptyItem); }}>Cancel edit</button>}
                  </div>
                </form>

                <div className="food-admin-records panel-card">
                  <h2>Menu catalogue <span>{items.length}</span></h2>
                  <div className="food-admin-table-wrap"><table className="food-admin-table">
                    <thead><tr><th>Item</th><th>Restaurant</th><th>Category</th><th>Price</th><th>Availability</th><th>Actions</th></tr></thead>
                    <tbody>{items.map((item) => (
                      <tr key={item.id}>
                        <td><strong>{item.name}</strong><small>{item.diet} · {item.prepMinutes} min</small></td>
                        <td>{restaurants.find((restaurant) => restaurant.id === item.restaurantId)?.name || '—'}</td>
                        <td>{item.category}</td>
                        <td>{price(item.pricePaise)}</td>
                        <td><span className={item.isAvailable ? 'food-open-label' : 'food-closed-label'}>{item.isAvailable ? 'Available' : 'Hidden'}</span></td>
                        <td className="food-admin-actions"><button type="button" onClick={() => editItem(item)}>Edit</button><button type="button" onClick={() => toggleItemAvailability(item)}>{item.isAvailable ? 'Hide' : 'Show'}</button><button type="button" aria-label={`Delete ${item.name}`} onClick={() => deleteItem(item)}><Trash2 size={14} /></button></td>
                      </tr>
                    ))}</tbody>
                  </table></div>
                </div>
              </section>
            )}

            {section === 'restaurants' && (
              <section className="food-admin-section">
                <form className="food-admin-form panel-card" onSubmit={submitRestaurant}>
                  <h2>{editingRestaurantId ? 'Edit restaurant' : 'Add restaurant'}</h2>
                  <div className="food-admin-form-grid">
                    <label>Name<input value={restaurantForm.name} onChange={(event) => setRestaurantForm({ ...restaurantForm, name: event.target.value })} required maxLength="120" /></label>
                    <label>Cuisine<input value={restaurantForm.cuisine} onChange={(event) => setRestaurantForm({ ...restaurantForm, cuisine: event.target.value })} required maxLength="200" /></label>
                    <label>Description<input value={restaurantForm.description} onChange={(event) => setRestaurantForm({ ...restaurantForm, description: event.target.value })} required maxLength="500" /></label>
                    <label>Image path<input value={restaurantForm.image} onChange={(event) => setRestaurantForm({ ...restaurantForm, image: event.target.value })} required /></label>
                    <label>Minimum order (₹)<input type="number" min="0" step="0.01" value={restaurantForm.minimumOrderRupees} onChange={(event) => setRestaurantForm({ ...restaurantForm, minimumOrderRupees: event.target.value })} /></label>
                    <label>Delivery fee (₹)<input type="number" min="0" step="0.01" value={restaurantForm.deliveryFeeRupees} onChange={(event) => setRestaurantForm({ ...restaurantForm, deliveryFeeRupees: event.target.value })} /></label>
                    <label>Free delivery above (₹)<input type="number" min="0" step="0.01" value={restaurantForm.freeDeliveryAboveRupees} onChange={(event) => setRestaurantForm({ ...restaurantForm, freeDeliveryAboveRupees: event.target.value })} /></label>
                    <label>Delivery minutes<input type="number" min="1" max="240" value={restaurantForm.deliveryMinutes} onChange={(event) => setRestaurantForm({ ...restaurantForm, deliveryMinutes: event.target.value })} /></label>
                  </div>
                  <div className="food-admin-form-actions">
                    <button className="primary-btn small" type="submit" disabled={saving}>{editingRestaurantId ? 'Save changes' : 'Add restaurant'}</button>
                    {editingRestaurantId && <button className="secondary-btn small" type="button" onClick={() => { setEditingRestaurantId(''); setRestaurantForm(emptyRestaurant); }}>Cancel edit</button>}
                  </div>
                </form>
                <div className="food-admin-records panel-card">
                  <h2>Restaurants <span>{restaurants.length}</span></h2>
                  {restaurants.map((restaurant) => (
                    <article className="food-admin-row" key={restaurant.id}>
                      <div><strong>{restaurant.name}</strong><span>{restaurant.cuisine} · {price(restaurant.deliveryFeePaise)} delivery</span></div>
                      <div className="food-admin-actions">
                        <button type="button" onClick={() => editRestaurant(restaurant)}>Edit</button>
                        <button type="button" onClick={() => toggleRestaurant(restaurant)}>{restaurant.isOpen ? 'Close orders' : 'Open orders'}</button>
                        <button type="button" aria-label={`Delete ${restaurant.name}`} onClick={() => deleteRestaurant(restaurant)}><Trash2 size={14} /></button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {section === 'categories' && (
              <section className="food-admin-records panel-card">
                <h2>Manage categories</h2>
                <form className="food-admin-inline-form" onSubmit={submitCategory}>
                  <label className="sr-only" htmlFor="food-new-category">New category name</label>
                  <input id="food-new-category" name="name" placeholder="New category name" maxLength="80" required />
                  <button className="primary-btn small" type="submit"><Plus size={15} /> Add category</button>
                </form>
                {categories.map((category) => (
                  <article className="food-admin-row" key={category.id}>
                    <div className="food-admin-category-edit">
                      <input aria-label={`Category name ${category.name}`} value={categoryNames[category.id] ?? category.name} onChange={(event) => setCategoryNames((current) => ({ ...current, [category.id]: event.target.value }))} maxLength="80" />
                      <span>{category.active ? 'Visible to customers' : 'Hidden'}</span>
                    </div>
                    <div className="food-admin-actions">
                      <button type="button" onClick={() => renameCategory(category)}>Save name</button>
                      <button type="button" onClick={() => toggleCategory(category)}>{category.active ? 'Deactivate' : 'Activate'}</button>
                      <button type="button" aria-label={`Delete ${category.name}`} onClick={() => deleteCategory(category)}><Trash2 size={14} /></button>
                    </div>
                  </article>
                ))}
              </section>
            )}

            {section === 'coupons' && (
              <section className="food-admin-section">
                <form className="food-admin-form panel-card" onSubmit={submitCoupon}>
                  <h2>Create offer</h2>
                  <div className="food-admin-form-grid">
                    <label>Code<input value={couponForm.code} onChange={(event) => setCouponForm({ ...couponForm, code: event.target.value.toUpperCase() })} maxLength="32" required /></label>
                    <label>Description<input value={couponForm.description} onChange={(event) => setCouponForm({ ...couponForm, description: event.target.value })} maxLength="240" required /></label>
                    <label>Discount type<select value={couponForm.discountType} onChange={(event) => setCouponForm({ ...couponForm, discountType: event.target.value })}><option value="percent">Percent</option><option value="fixed">Fixed ₹</option></select></label>
                    <label>{couponForm.discountType === 'percent' ? 'Percent off' : 'Amount off (₹)'}<input type="number" min="1" max={couponForm.discountType === 'percent' ? '100' : '100000'} value={couponForm.discountValue} onChange={(event) => setCouponForm({ ...couponForm, discountValue: event.target.value })} required /></label>
                    <label>Minimum order (₹)<input type="number" min="0" step="0.01" value={couponForm.minimumOrderRupees} onChange={(event) => setCouponForm({ ...couponForm, minimumOrderRupees: event.target.value })} /></label>
                    {couponForm.discountType === 'percent' && <label>Maximum discount (₹)<input type="number" min="0" step="0.01" value={couponForm.maxDiscountRupees} onChange={(event) => setCouponForm({ ...couponForm, maxDiscountRupees: event.target.value })} /></label>}
                  </div>
                  <button className="primary-btn small" type="submit" disabled={saving}>Create offer</button>
                </form>
                <div className="food-admin-records panel-card">
                  <h2>Offers <span>{coupons.length}</span></h2>
                  {coupons.map((coupon) => (
                    <article className="food-admin-row" key={coupon.id}>
                      <div><strong>{coupon.code}</strong><span>{coupon.description} · {coupon.active ? 'Active' : 'Inactive'}</span></div>
                      <div className="food-admin-actions">
                        <button type="button" onClick={() => toggleCoupon(coupon)}>{coupon.active ? 'Deactivate' : 'Activate'}</button>
                        <button type="button" aria-label={`Delete ${coupon.code}`} onClick={() => deleteCoupon(coupon)}><Trash2 size={14} /></button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            )}

            {section === 'orders' && (
              <section className="food-admin-records panel-card">
                <h2>Order management <span>{orders.length}</span></h2>
                <div className="food-admin-table-wrap"><table className="food-admin-table">
                  <thead><tr><th>Order</th><th>Items</th><th>Total</th><th>Payment</th><th>Status</th><th>Update status</th></tr></thead>
                  <tbody>{orders.map((order) => (
                    <tr key={order.id}>
                      <td><strong>{order.orderNumber}</strong><small>{new Date(order.createdAt).toLocaleString()}</small></td>
                      <td>{order.items.map((item) => `${item.quantity} × ${item.name}`).join(', ')}</td>
                      <td>{price(order.totalPaise)}</td>
                      <td>
                        {paymentMethodLabel(order.paymentMethod)} · {paymentStatusLabel(order.paymentStatus)}
                        {order.demoMode && order.transactionId && <small>Demo · {order.transactionId}</small>}
                      </td>
                      <td>{order.status}</td>
                      <td><select value={order.status} disabled={['Delivered', 'Cancelled'].includes(order.status)} aria-label={`Update ${order.orderNumber} status`} onChange={(event) => updateOrder(order, event.target.value)}>{STATUS_OPTIONS.map((status) => <option key={status}>{status}</option>)}</select></td>
                    </tr>
                  ))}</tbody>
                </table></div>
              </section>
            )}
          </>
        )}
      </main>
    </CampusAppFrame>
  );
}

