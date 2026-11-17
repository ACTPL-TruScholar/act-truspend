import { DAY_MS } from '../lib/format.js';
import { CASE_INSENSITIVE } from '../store/store.js';

/** TruSpend's education merchant registry. Unknown payee VPAs are treated as unregistered. */
export class MerchantRegistry {
  store;

  constructor(store) {
    this.store = store;
  }

  async list() {
    return this.store.all('merchants', { sort: { name: 1 }, collation: CASE_INSENSITIVE });
  }

  async resolve(vpa, now) {
    const normalised = vpa.trim().toLowerCase();
    const merchant = await this.store.findOne('merchants', { vpa: normalised }, { collation: CASE_INSENSITIVE });
    if (!merchant) {
      return { id: null, name: 'Unregistered payee', vpa: normalised, mcc: null, category: null, verified: false, registeredDays: null };
    }
    return {
      id: merchant.id,
      name: merchant.name,
      vpa: merchant.vpa,
      mcc: merchant.mcc,
      category: merchant.category,
      verified: merchant.verified,
      registeredDays: Math.max(0, Math.floor((now.getTime() - Date.parse(merchant.registeredOn)) / DAY_MS)),
    };
  }
}
