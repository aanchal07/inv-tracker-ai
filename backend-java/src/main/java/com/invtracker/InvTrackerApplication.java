package com.invtracker;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

/**
 * Investment Portfolio Tracker Application
 * 
 * A type-safe financial portfolio tracking system built with Spring Boot.
 * Features:
 * - Track multiple asset types: Stocks, Mutual Funds, Fixed Deposits, Bank Accounts
 * - Point-in-time value snapshots for net worth tracking
 * - Financial calculations with BigDecimal precision
 * - XIRR calculation for portfolio returns
 * - Quarterly interest accrual for FDs (tax planning)
 */
@SpringBootApplication
public class InvTrackerApplication {

    public static void main(String[] args) {
        SpringApplication.run(InvTrackerApplication.class, args);
    }
}

