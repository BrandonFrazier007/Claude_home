// Example of how to create a specialized AAPL stock price agent
// This demonstrates the agent creation process

const agentCreationRequest = {
  name: "AAPL Stock Price Agent",
  description: "Specialized agent for retrieving and monitoring Apple Inc. (AAPL) stock price and financial data",
  requiredCapabilities: [
    "financial-data-retrieval",
    "stock-market-apis", 
    "real-time-monitoring",
    "market-data-analysis",
    "price-alerts"
  ],
  specialization: "financial-data-agent",
  performanceRequirements: {
    maxResponseTime: 2000, // 2 seconds for real-time data
    minSuccessRate: 0.98,  // High reliability for financial data
    maxConcurrentTasks: 10  // Handle multiple stock queries
  },
  taskContext: {
    originalTask: "Check AAPL stock price",
    stockSymbol: "AAPL",
    dataProviders: ["Alpha Vantage", "IEX Cloud", "Yahoo Finance"],
    refreshInterval: 60000 // Update every minute
  }
};

// The generated agent would have code like this:
const generatedAgentCode = `
export class AAPLStockPriceAgent implements Agent {
  private apiKey: string;
  private baseUrl: string = 'https://api.iexcloud.io/v1';
  private cachedPrice: number | null = null;
  private lastUpdate: Date | null = null;
  private cacheTimeout = 60000; // 1 minute cache

  constructor(config: AgentConfig) {
    this.apiKey = config.apiKey || process.env.IEX_CLOUD_API_KEY;
    if (!this.apiKey) {
      throw new Error('API key required for stock data access');
    }
  }

  async processMessage(message: any): Promise<any> {
    const { action, symbol = 'AAPL' } = message;
    
    switch (action) {
      case 'getCurrentPrice':
        return await this.getCurrentPrice(symbol);
      case 'getQuote':
        return await this.getDetailedQuote(symbol);
      case 'getPriceHistory':
        return await this.getPriceHistory(symbol, message.period || '1d');
      case 'setAlert':
        return await this.setPriceAlert(symbol, message.targetPrice, message.condition);
      default:
        return await this.getCurrentPrice(symbol);
    }
  }

  async getCurrentPrice(symbol: string): Promise<{
    symbol: string;
    price: number;
    change: number;
    changePercent: number;
    timestamp: Date;
  }> {
    // Check cache first
    if (this.cachedPrice && this.lastUpdate && 
        (Date.now() - this.lastUpdate.getTime()) < this.cacheTimeout) {
      return {
        symbol,
        price: this.cachedPrice,
        change: 0, // Would need to calculate from previous
        changePercent: 0,
        timestamp: this.lastUpdate
      };
    }

    try {
      const response = await fetch(
        \`\${this.baseUrl}/data/core/quote/\${symbol}?token=\${this.apiKey}\`
      );
      
      if (!response.ok) {
        throw new Error(\`API request failed: \${response.status}\`);
      }
      
      const data = await response.json();
      
      // Update cache
      this.cachedPrice = data.latestPrice;
      this.lastUpdate = new Date();
      
      return {
        symbol: data.symbol,
        price: data.latestPrice,
        change: data.change,
        changePercent: data.changePercent * 100,
        timestamp: new Date(data.latestUpdate)
      };
    } catch (error) {
      console.error('Failed to fetch stock price:', error);
      throw new Error(\`Unable to retrieve stock price for \${symbol}: \${error.message}\`);
    }
  }

  async getDetailedQuote(symbol: string): Promise<any> {
    try {
      const response = await fetch(
        \`\${this.baseUrl}/data/core/quote/\${symbol}?token=\${this.apiKey}\`
      );
      
      const data = await response.json();
      
      return {
        symbol: data.symbol,
        companyName: data.companyName,
        price: data.latestPrice,
        change: data.change,
        changePercent: data.changePercent * 100,
        marketCap: data.marketCap,
        volume: data.latestVolume,
        avgVolume: data.avgTotalVolume,
        week52High: data.week52High,
        week52Low: data.week52Low,
        peRatio: data.peRatio,
        timestamp: new Date(data.latestUpdate)
      };
    } catch (error) {
      throw new Error(\`Unable to retrieve detailed quote for \${symbol}: \${error.message}\`);
    }
  }

  async getPriceHistory(symbol: string, period: string): Promise<any[]> {
    try {
      const response = await fetch(
        \`\${this.baseUrl}/data/core/historical-prices/\${symbol}?range=\${period}&token=\${this.apiKey}\`
      );
      
      const data = await response.json();
      
      return data.map(item => ({
        date: item.date,
        open: item.open,
        high: item.high,
        low: item.low,
        close: item.close,
        volume: item.volume
      }));
    } catch (error) {
      throw new Error(\`Unable to retrieve price history for \${symbol}: \${error.message}\`);
    }
  }

  async setPriceAlert(symbol: string, targetPrice: number, condition: 'above' | 'below'): Promise<{
    alertId: string;
    message: string;
  }> {
    // In a real implementation, this would set up monitoring
    const alertId = \`alert-\${Date.now()}-\${Math.random().toString(36).substr(2, 9)}\`;
    
    // Store alert configuration (would use database in production)
    const alertConfig = {
      id: alertId,
      symbol,
      targetPrice,
      condition,
      created: new Date(),
      active: true
    };
    
    return {
      alertId,
      message: \`Price alert set for \${symbol} when price goes \${condition} $\${targetPrice}\`
    };
  }

  getCapabilities(): string[] {
    return [
      'financial-data-retrieval',
      'stock-market-apis',
      'real-time-monitoring', 
      'market-data-analysis',
      'price-alerts'
    ];
  }

  getStatus(): {
    isHealthy: boolean;
    lastUpdate: Date | null;
    cacheStatus: string;
  } {
    return {
      isHealthy: this.apiKey !== null,
      lastUpdate: this.lastUpdate,
      cacheStatus: this.cachedPrice ? 'cached' : 'empty'
    };
  }
}`;

console.log('Agent Creation Request:', JSON.stringify(agentCreationRequest, null, 2));
console.log('\nGenerated Agent Code Preview:');
console.log(generatedAgentCode.substring(0, 500) + '...');

// Example usage of the created agent
const exampleUsage = {
  message: "The AAPL Stock Price Agent would be automatically created and registered",
  capabilities: agentCreationRequest.requiredCapabilities,
  example_calls: [
    {
      action: "getCurrentPrice",
      symbol: "AAPL",
      expected_response: {
        symbol: "AAPL",
        price: 150.25,
        change: -2.30,
        changePercent: -1.51,
        timestamp: "2024-01-15T16:00:00Z"
      }
    },
    {
      action: "getQuote", 
      symbol: "AAPL",
      expected_response: {
        symbol: "AAPL",
        companyName: "Apple Inc.",
        price: 150.25,
        change: -2.30,
        changePercent: -1.51,
        marketCap: 2400000000000,
        volume: 45000000,
        peRatio: 25.4
      }
    }
  ]
};

console.log('\nExample Usage:', JSON.stringify(exampleUsage, null, 2));