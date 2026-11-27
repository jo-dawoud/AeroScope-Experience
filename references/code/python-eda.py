# Excerpts from 04_exploratory_data_analysis.html; evidence, not standalone executable script.

# Original notebook cell 2
completed = flights[flights['FLIGHT_STATUS'] == 'Completed']
monthly = completed.groupby('MONTH')['ARRIVAL_DELAY_15PLUS'].mean().mul(100)
print(monthly.round(2))
monthly.plot(marker='o', title='Arrival Delays (15+ min) by Month')
plt.ylabel('Delayed Flights (%)')
plt.xlabel('Month')
plt.xticks(range(1, 13))
plt.tight_layout()
plt.show()

# Original notebook cell 3
airline_delays = (completed.groupby('AIRLINE_NAME')['ARRIVAL_DELAY_15PLUS']
                  .agg(['mean', 'size'])
                  .sort_values('mean', ascending=False))
airline_delays['delay_pct'] = airline_delays['mean'] * 100
print(airline_delays[['size', 'delay_pct']].round(2))
airline_delays['delay_pct'].sort_values().plot(kind='barh', title='Arrival Delays by Airline')
plt.xlabel('Delayed Flights (%)')
plt.tight_layout()
plt.show()

# Original notebook cell 4
cancellation_rate = flights.groupby('MONTH')['CANCELLED'].mean().mul(100)
print(cancellation_rate.round(2))
cancellation_rate.plot(kind='bar', title='Cancellation Rate by Month')
plt.xlabel('Month')
plt.ylabel('Cancelled Flights (%)')
plt.tight_layout()
plt.show()
