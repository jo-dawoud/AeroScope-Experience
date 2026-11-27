# Excerpts from 03_data_cleaning_feature_engineering_clean.html; evidence, not standalone executable script.

# Original notebook cell 1
flights['FLIGHT_STATUS'] = np.select(
    [flights['CANCELLED'].eq(1), flights['DIVERTED'].eq(1)],
    ['Cancelled', 'Diverted'],
    default='Completed'
)
print(flights['FLIGHT_STATUS'].value_counts())

# Original notebook cell 2
mapping = pd.read_csv(reference / 'airport_id_to_iata_task04_candidate.csv', dtype='string')
mapping['AIRPORT_ID'] = mapping['AIRPORT_ID'].str.strip()
mapping['IATA_CODE'] = mapping['IATA_CODE'].str.strip().str.upper()
assert not mapping['AIRPORT_ID'].duplicated().any()
assert mapping['IATA_CODE'].str.fullmatch(r'[A-Z]{3}').all()

airport_map = mapping.set_index('AIRPORT_ID')['IATA_CODE']
known_airports = set(airports['IATA_CODE'].dropna().str.upper())

for side in ['ORIGIN', 'DESTINATION']:
    col = f'{side}_AIRPORT'
    original = flights[col].str.strip().str.upper()
    numeric = original.str.fullmatch(r'\d+').fillna(False)
    mapped = original.map(airport_map)
    flights[col + '_RAW'] = flights[col]
    flights[col] = original.where(~numeric, mapped)
    flights[f'{side}_AIRPORT_UNRESOLVED'] = ~flights[col].isin(known_airports)
    print(side, 'unresolved:', int(flights[f'{side}_AIRPORT_UNRESOLVED'].sum()))

# ID 15497 is a provisional mapping; keep a flag for review.
flights['AIRPORT_MAPPING_REVIEW'] = (
    flights['ORIGIN_AIRPORT_RAW'].eq('15497') |
    flights['DESTINATION_AIRPORT_RAW'].eq('15497')
).fillna(False)
print('Provisional mapping rows:', int(flights['AIRPORT_MAPPING_REVIEW'].sum()))

# Original notebook cell 4
flights['ARRIVAL_DELAY_15PLUS'] = (
    flights['FLIGHT_STATUS'].eq('Completed') & flights['ARRIVAL_DELAY'].ge(15)
).astype('int8')
flights['DEPARTURE_DELAY_15PLUS'] = (
    flights['FLIGHT_STATUS'].ne('Cancelled') & flights['DEPARTURE_DELAY'].ge(15)
).astype('int8')
flights['EXTREME_DELAY_FLAG'] = (
    flights['ARRIVAL_DELAY'].gt(1440) | flights['DEPARTURE_DELAY'].gt(1440)
).astype('int8')
flights['NEGATIVE_ARRIVAL_DELAY_FLAG'] = flights['ARRIVAL_DELAY'].lt(0).astype('int8')
print('Extreme delay rows:', int(flights['EXTREME_DELAY_FLAG'].sum()))

# Original notebook cell 6
assert len(flights) == original_rows
assert flights['FLIGHT_DATE'].notna().all()
assert flights['AIRLINE_NAME'].notna().all()
assert (flights['DISTANCE'].dropna() > 0).all()
assert flights['FLIGHT_STATUS'].value_counts().sum() == original_rows
assert not flights['ORIGIN_AIRPORT_UNRESOLVED'].any()
assert not flights['DESTINATION_AIRPORT_UNRESOLVED'].any()

report = {
    'source_rows': original_rows,
    'export_rows': len(flights),
    'completed': int(flights['FLIGHT_STATUS'].eq('Completed').sum()),
    'cancelled': int(flights['FLIGHT_STATUS'].eq('Cancelled').sum()),
    'diverted': int(flights['FLIGHT_STATUS'].eq('Diverted').sum()),
    'origin_airport_unresolved': int(flights['ORIGIN_AIRPORT_UNRESOLVED'].sum()),
    'destination_airport_unresolved': int(flights['DESTINATION_AIRPORT_UNRESOLVED'].sum()),
    'airport_mapping_used': True,
    'provisional_mapping_rows': int(flights['AIRPORT_MAPPING_REVIEW'].sum()),
    'missing_scheduled_time': int(flights['SCHEDULED_TIME'].isna().sum()),
    'extreme_delay_rows': int(flights['EXTREME_DELAY_FLAG'].sum()),
    'potential_duplicate_key_rows': int(flights['POTENTIAL_DUPLICATE_KEY'].sum())
}
print(json.dumps(report, indent=2))
