/**
 * Dependency Injection Container
 * 
 * Manages all service dependencies and their lifecycle.
 * Follows the Inversion of Control (IoC) pattern.
 * 
 * Benefits:
 * - Loose coupling between components
 * - Easy testing (mock injection)
 * - Single point of configuration
 * - Centralized dependency management
 */

class Container {
  constructor() {
    this.services = new Map();
    this.singletons = new Map(); // Cache for singleton instances
  }

  /**
   * Register a service factory function
   * @param {string} name - Service identifier
   * @param {Function} factory - Factory function that creates the service
   * @param {Object} options - Configuration options
   * @param {boolean} options.singleton - If true, reuse same instance (default: true)
   */
  register(name, factory, options = {}) {
    const { singleton = true } = options;

    this.services.set(name, {
      factory,
      singleton,
      instance: null
    });
  }

  /**
   * Resolve a service by name
   * @param {string} name - Service identifier
   * @returns {*} The resolved service instance
   * @throws {Error} If service not found
   */
  resolve(name) {
    const serviceConfig = this.services.get(name);

    if (!serviceConfig) {
      throw new Error(`Service "${name}" not registered in container`);
    }

    // For singletons, return cached instance if available
    if (serviceConfig.singleton) {
      if (serviceConfig.instance) {
        return serviceConfig.instance;
      }

      // Create and cache instance
      const instance = serviceConfig.factory(this);
      serviceConfig.instance = instance;
      return instance;
    }

    // For non-singletons, create new instance each time
    return serviceConfig.factory(this);
  }

  /**
   * Check if a service is registered
   * @param {string} name - Service identifier
   * @returns {boolean}
   */
  has(name) {
    return this.services.has(name);
  }

  /**
   * Clear all services (useful for testing)
   */
  clear() {
    this.services.clear();
    this.singletons.clear();
  }

  /**
   * Get all registered service names
   * @returns {Array<string>}
   */
  getServices() {
    return Array.from(this.services.keys());
  }
}

module.exports = Container;
