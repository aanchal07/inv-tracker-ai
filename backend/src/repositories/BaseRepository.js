/**
 * BaseRepository - Abstract base class for all repositories
 * 
 * Implements common CRUD operations and query patterns.
 * All repositories should extend this class.
 * 
 * Follows:
 * - Single Responsibility Principle: Only handles data access
 * - Open/Closed Principle: Open for extension, closed for modification
 * - Liskov Substitution Principle: Can substitute any repository for another
 */

const { ObjectId } = require('mongodb');

class BaseRepository {
  /**
   * @param {MongoDB Collection} collection - MongoDB collection instance
   * @param {string} collectionName - Name of collection (for logging/debugging)
   */
  constructor(collection, collectionName) {
    if (!collection) {
      throw new Error('Collection is required for BaseRepository');
    }
    this.collection = collection;
    this.collectionName = collectionName || 'unknown';
  }

  /**
   * Transform MongoDB _id to frontend-friendly id
   * @private
   * @param {Object} doc - MongoDB document
   * @returns {Object} Document with transformed id
   */
  _transformId(doc) {
    if (!doc) return null;
    const { _id, ...rest } = doc;
    return { 
      id: _id.toHexString(), 
      ...rest 
    };
  }

  /**
   * Transform array of documents
   * @private
   * @param {Array} docs - MongoDB documents
   * @returns {Array} Documents with transformed ids
   */
  _transformIdArray(docs) {
    return docs.map(doc => this._transformId(doc));
  }

  /**
   * Convert string ID to ObjectId
   * @private
   * @param {string|ObjectId} id - ID to convert
   * @returns {ObjectId}
   * @throws {Error} If ID format is invalid
   */
  _toObjectId(id) {
    if (ObjectId.isValid(id)) {
      return new ObjectId(id);
    }
    throw new Error(`Invalid ID format: ${id}`);
  }

  /**
   * Create a new document
   * @param {Object} data - Document data
   * @returns {Promise<Object>} Created document with id
   * @throws {Error} If insertion fails
   */
  async create(data) {
    try {
      const result = await this.collection.insertOne(data);
      return this._transformId({ _id: result.insertedId, ...data });
    } catch (error) {
      throw new Error(`Failed to create ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Find document by ID
   * @param {string} id - Document ID
   * @returns {Promise<Object|null>} Document or null if not found
   */
  async findById(id) {
    try {
      // Return null for invalid IDs instead of throwing
      if (!ObjectId.isValid(id)) {
        return null;
      }
      const objectId = new ObjectId(id);
      const doc = await this.collection.findOne({ _id: objectId });
      return this._transformId(doc);
    } catch (error) {
      throw new Error(`Failed to find ${this.collectionName} by ID: ${error.message}`);
    }
  }

  /**
   * Find all documents matching filter
   * @param {Object} filter - MongoDB query filter
   * @param {Object} options - Query options (sort, limit, etc)
   * @returns {Promise<Array>} Array of documents
   */
  async findAll(filter = {}, options = {}) {
    try {
      const query = this.collection.find(filter);
      
      if (options.sort) {
        query.sort(options.sort);
      }
      if (options.limit) {
        query.limit(options.limit);
      }
      if (options.skip) {
        query.skip(options.skip);
      }
      
      const docs = await query.toArray();
      return this._transformIdArray(docs);
    } catch (error) {
      throw new Error(`Failed to find all ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Find first document matching filter
   * @param {Object} filter - MongoDB query filter
   * @returns {Promise<Object|null>} Document or null
   */
  async findOne(filter = {}) {
    try {
      const doc = await this.collection.findOne(filter);
      return this._transformId(doc);
    } catch (error) {
      throw new Error(`Failed to find ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Update document by ID
   * @param {string} id - Document ID
   * @param {Object} updateData - Update operations (use MongoDB operators: $set, $inc, etc)
   * @returns {Promise<Object|null>} Updated document or null if not found
   */
  async update(id, updateData) {
    try {
      const objectId = this._toObjectId(id);
      const result = await this.collection.findOneAndUpdate(
        { _id: objectId },
        { $set: updateData },
        { returnDocument: 'after' }
      );
      return this._transformId(result);
    } catch (error) {
      throw new Error(`Failed to update ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Update with MongoDB operators
   * @param {string} id - Document ID
   * @param {Object} operators - MongoDB operators ($set, $inc, $push, etc)
   * @returns {Promise<Object|null>} Updated document or null
   */
  async updateWithOperators(id, operators) {
    try {
      const objectId = this._toObjectId(id);
      const result = await this.collection.findOneAndUpdate(
        { _id: objectId },
        operators,
        { returnDocument: 'after' }
      );
      return this._transformId(result);
    } catch (error) {
      throw new Error(`Failed to update ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Delete document by ID (soft or hard delete)
   * @param {string} id - Document ID
   * @param {boolean} soft - If true, sets status to 'Deleted'; if false, removes document
   * @returns {Promise<boolean>} True if deleted, false if not found
   */
  async delete(id, soft = false) {
    try {
      const objectId = this._toObjectId(id);
      
      if (soft) {
        // Soft delete: set status to 'Deleted'
        const result = await this.collection.findOneAndUpdate(
          { _id: objectId },
          { $set: { status: 'Deleted' } },
          { returnDocument: 'after' }
        );
        return result !== null;
      } else {
        // Hard delete: remove document
        const result = await this.collection.deleteOne({ _id: objectId });
        return result.deletedCount > 0;
      }
    } catch (error) {
      throw new Error(`Failed to delete ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Count documents matching filter
   * @param {Object} filter - MongoDB query filter
   * @returns {Promise<number>} Count of documents
   */
  async count(filter = {}) {
    try {
      return await this.collection.countDocuments(filter);
    } catch (error) {
      throw new Error(`Failed to count ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Aggregate documents using MongoDB aggregation pipeline
   * @param {Array} pipeline - MongoDB aggregation pipeline
   * @returns {Promise<Array>} Aggregation results
   */
  async aggregate(pipeline) {
    try {
      const results = await this.collection.aggregate(pipeline).toArray();
      return results;
    } catch (error) {
      throw new Error(`Failed to aggregate ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Check if document exists
   * @param {Object} filter - MongoDB query filter
   * @returns {Promise<boolean>}
   */
  async exists(filter = {}) {
    try {
      const doc = await this.collection.findOne(filter, { projection: { _id: 1 } });
      return doc !== null;
    } catch (error) {
      throw new Error(`Failed to check existence in ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Delete all documents matching filter (DANGEROUS!)
   * @param {Object} filter - MongoDB query filter
   * @returns {Promise<number>} Number of deleted documents
   */
  async deleteMany(filter = {}) {
    try {
      const result = await this.collection.deleteMany(filter);
      return result.deletedCount;
    } catch (error) {
      throw new Error(`Failed to delete many from ${this.collectionName}: ${error.message}`);
    }
  }

  /**
   * Bulk operations
   * @param {Array} operations - Array of bulk write operations
   * @returns {Promise<Object>} Bulk write result
   */
  async bulkWrite(operations) {
    try {
      return await this.collection.bulkWrite(operations);
    } catch (error) {
      throw new Error(`Failed to bulk write to ${this.collectionName}: ${error.message}`);
    }
  }
}

module.exports = BaseRepository;
