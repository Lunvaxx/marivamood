import { useState } from 'react';
import {
  COIN_RULES,
  SHOP_ITEMS,
  SLIME_ACCESSORIES,
} from '../lib/achievements.js';
import { SlimeFigure } from './SlimeMascot.jsx';

export default function SlimeWardrobeView({
  palette,
  mood,
  slimeMotion = true,
  followCursor = true,
  equippedAccessory = 'none',
  inventoryIds = [],
  availableCoins = 0,
  earnedCoins = 0,
  pettedToday = false,
  onEquipAccessory,
  onBuyShopItem,
  onToggleSlimeMotion,
  onToggleFollowCursor,
  onSlimeTap,
  onNavigate,
}) {
  const [subTab, setSubTab] = useState('inventory');
  const [buyingId, setBuyingId] = useState('');
  const [feedback, setFeedback] = useState(null);

  const uniqueInventory = [...new Set(inventoryIds.filter((id) => SLIME_ACCESSORIES[id]))];

  function handlePetFromWardrobe() {
    const res = onSlimeTap ? onSlimeTap() : null;
    if (res?.awardedToday) {
      setFeedback({
        type: 'ok',
        text: '¡Mimo diario completado! Has recibido +10 monedas Slime.',
      });
    } else {
      setFeedback({
        type: 'info',
        text: 'Ya recibiste tus +10 monedas por mimar al Slime hoy. ¡Vuelve mañana para otra recompensa!',
      });
    }
  }

  async function handlePurchase(item) {
    if (!onBuyShopItem || item.comingSoon) return;
    if (uniqueInventory.includes(item.id)) return;
    if (availableCoins < item.price) {
      setFeedback({
        type: 'error',
        text: `Te faltan ${item.price - availableCoins} monedas para desbloquear «${item.title}».`,
      });
      return;
    }

    setBuyingId(item.id);
    setFeedback(null);
    try {
      await onBuyShopItem(item);
      setFeedback({
        type: 'ok',
        text: `«${item.title}» añadida a tu inventario. Equípala cuando quieras desde la pestaña Inventario.`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err?.message || 'No se pudo completar el canje.',
      });
    } finally {
      setBuyingId('');
    }
  }

  const coinItems = SHOP_ITEMS.filter((i) => i.section === 'coins');
  const seriesMovieItems = SHOP_ITEMS.filter((i) => i.section === 'series_movies');
  const specialFxItems = SHOP_ITEMS.filter((i) => i.section === 'special_fx');

  return (
    <section className="liquid-card panel-card">
      <div className="panel-header-row">
        <div>
          <h2 className="panel-title">Personalizar Slime · Inventario y Tienda</h2>
          <p className="panel-subtitle">
            Elige manualmente qué lleva puesto vuestro Slime o canjea monedas por nuevos accesorios.
          </p>
        </div>

        <div className="hero-actions">
          <span className="coins-wallet-pill" title={`Total ganado: ${earnedCoins} monedas`}>
            ● {availableCoins} monedas
          </span>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onNavigate('achievements')}
          >
            Ver logros
          </button>
          <button
            type="button"
            className="btn-secondary"
            onClick={() => onNavigate('cabin')}
          >
            Volver al inicio
          </button>
        </div>
      </div>

      {/* Escenario de vista previa en vivo */}
      <div className="wardrobe-preview-card">
        <div className="wardrobe-slime-box">
          <SlimeFigure
            palette={palette}
            mood={mood}
            size={180}
            accessory={equippedAccessory}
          />
        </div>

        <div className="wardrobe-preview-info">
          <div className="hero-eyebrow">Aspecto actual en la sala</div>
          <h3 className="panel-title">
            {equippedAccessory && equippedAccessory !== 'none' && SLIME_ACCESSORIES[equippedAccessory]
              ? SLIME_ACCESSORIES[equippedAccessory].label
              : 'Slime al natural (sin accesorio)'}
          </h3>
          <p className="panel-subtitle">
            {equippedAccessory && equippedAccessory !== 'none' && SLIME_ACCESSORIES[equippedAccessory]
              ? SLIME_ACCESSORIES[equippedAccessory].desc
              : 'Selecciona cualquier objeto de tu inventario para probárselo.'}
          </p>

          <div className="hero-actions">
            <button
              type="button"
              className="btn-secondary"
              onClick={handlePetFromWardrobe}
            >
              {pettedToday ? 'Mimo diario reclamado (+10)' : 'Mimar al Slime (+10 monedas)'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onToggleFollowCursor && onToggleFollowCursor(!followCursor)}
            >
              Seguir cursor: {followCursor ? 'Activado' : 'Paseo libre'}
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => onToggleSlimeMotion(!slimeMotion)}
            >
              Movimiento: {slimeMotion ? 'Activado' : 'Pausado'}
            </button>
          </div>
        </div>
      </div>

      {feedback && (
        <div className={`form-alert is-${feedback.type}`} role="status">
          {feedback.text}
        </div>
      )}

      {/* Sub-pestañas: Inventario vs Tienda */}
      <div className="filter-pills">
        <button
          type="button"
          className={`chip chip-btn ${subTab === 'inventory' ? 'is-active' : ''}`}
          onClick={() => setSubTab('inventory')}
        >
          Mi Inventario ({uniqueInventory.length})
        </button>
        <button
          type="button"
          className={`chip chip-btn ${subTab === 'shop' ? 'is-active' : ''}`}
          onClick={() => setSubTab('shop')}
        >
          Tienda del Slime
        </button>
      </div>

      {subTab === 'inventory' ? (
        <div className="wardrobe-grid">
          <article
            className={`wardrobe-item-card ${equippedAccessory === 'none' ? 'is-selected' : ''}`}
          >
            <div className="wardrobe-thumb">
              <SlimeFigure palette={palette} mood="happy" size={84} accessory="none" />
            </div>
            <div className="wardrobe-item-title">Al natural</div>
            <div className="wardrobe-item-meta">Aspecto original sin complementos</div>
            <button
              type="button"
              className={`mini-btn ${equippedAccessory === 'none' ? 'is-equipped-btn' : ''}`}
              onClick={() => onEquipAccessory('none')}
            >
              {equippedAccessory === 'none' ? 'Equipado' : 'Equipar'}
            </button>
          </article>

          {uniqueInventory.map((accId) => {
            const acc = SLIME_ACCESSORIES[accId];
            const isEquipped = equippedAccessory === accId;
            return (
              <article
                key={accId}
                className={`wardrobe-item-card ${isEquipped ? 'is-selected' : ''}`}
              >
                <div className="wardrobe-thumb">
                  <SlimeFigure palette={palette} mood="happy" size={84} accessory={accId} />
                </div>
                <div className="wardrobe-item-title">{acc.label}</div>
                <div className="wardrobe-item-meta">{acc.source}</div>
                <button
                  type="button"
                  className={`mini-btn ${isEquipped ? 'is-equipped-btn' : ''}`}
                  onClick={() => onEquipAccessory(isEquipped ? 'none' : accId)}
                >
                  {isEquipped ? 'Quitar' : 'Equipar'}
                </button>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="shop-sections-stack">
          <div className="custom-list-box">
            <div className="field-label">¿Cómo ganar monedas Slime?</div>
            <div className="coin-rules-grid">
              {COIN_RULES.map((rule) => (
                <div key={rule.label} className="coin-rule-row">
                  <span>{rule.label}</span>
                  <strong className="review-stars-badge">{rule.coins}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="category-group-label">COMPLEMENTOS DE CABAÑA · DISPONIBLES</div>
          <div className="wardrobe-grid">
            {coinItems.map((item) => {
              const owned = uniqueInventory.includes(item.id);
              return (
                <article key={item.id} className="wardrobe-item-card">
                  <div className="wardrobe-thumb">
                    <SlimeFigure palette={palette} mood="happy" size={84} accessory={item.id} />
                  </div>
                  <div className="wardrobe-item-title">{item.title}</div>
                  <div className="wardrobe-item-meta">{item.desc}</div>
                  {owned ? (
                    <button
                      type="button"
                      className="mini-btn is-equipped-btn"
                      onClick={() => setSubTab('inventory')}
                    >
                      En tu inventario
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn-primary"
                      disabled={buyingId === item.id || availableCoins < item.price}
                      onClick={() => handlePurchase(item)}
                    >
                      {buyingId === item.id ? 'Canjeando…' : `Canjear · ${item.price} monedas`}
                    </button>
                  )}
                </article>
              );
            })}
          </div>

          <div className="category-group-label">
            OUTFITS DE PELIS Y SERIES · PRÓXIMAMENTE
          </div>
          <div className="wardrobe-grid">
            {seriesMovieItems.map((item) => (
              <article key={item.id} className="wardrobe-item-card is-coming-soon">
                <span className="shop-tag-pill">Próximamente</span>
                <div className="wardrobe-item-title">{item.title}</div>
                <div className="wardrobe-item-meta">{item.subtitle}</div>
                <p className="search-result-synopsis">{item.desc}</p>
                <div className="wardrobe-item-meta">Precio previsto: {item.price} monedas</div>
              </article>
            ))}
          </div>

          <div className="category-group-label">
            EDICIÓN ESPECIAL CON EFECTOS · PRÓXIMAMENTE
          </div>
          <div className="wardrobe-grid">
            {specialFxItems.map((item) => (
              <article key={item.id} className="wardrobe-item-card is-special-paid">
                <span className="shop-tag-pill is-gold">Edición Especial · De pago</span>
                <div className="wardrobe-item-title">{item.title}</div>
                <div className="wardrobe-item-meta">{item.subtitle}</div>
                <p className="search-result-synopsis">{item.desc}</p>
                <div className="wardrobe-item-meta">{item.priceLabel}</div>
              </article>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}