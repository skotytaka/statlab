'use strict';
/* Demo exercise: prices of apartments (made-up data, demo/data/apartments_demo.xlsx).
   One assignment = one session; its tasks are steps that share the state (data, new variables, the last model).
   Expected outputs are filled by StatLab itself (build/exlib.js withOutputs without a Stata log). */
const { menu, M, ui, b, E_DISP } = require('../build/exlib.js');
const F = 'apartments_demo.xlsx';

const ex = {
  id: 'demo-st1',
  title: 'Apartment prices in a small town',
  files: [F],
  start: [],
  intro: 'Data: the sheet “data” of the workbook <i>apartments_demo.xlsx</i> – 50 made-up apartments: <i>price</i> – price of the apartment (thousand EUR), <i>area</i> – floor area (m²), <i>rooms</i> – number of rooms, <i>dist</i> – distance from the town centre (km), <i>balcony</i> – 1 = the apartment has a balcony, 0 = it has not.',
  steps: [
    {
      id: '1',
      task: 'Load the data from the sheet “data” (the first row holds the variable names).',
      cmds: ['import excel "apartments_demo.xlsx", sheet("data") firstrow clear'],
      menu: [menu.importExcel(F, 'data')],
      explain: ['loads the sheet “data”; <code>firstrow</code> = the first row holds the variable names, <code>clear</code> removes data already in memory'],
      questions: [{ q: 'How many variables does the dataset have (see the Variables window)?', type: 'num', value: 6, tol: 0, why: 'id, price, area, rooms, dist, balcony.' }],
      interp: '<p>Memory now holds 50 observations (apartments) and 6 variables. These are <b>cross-section data</b> – all apartments are observed at the same time, so the order of the rows means nothing. Keep the units in mind: price is in <b>thousand EUR</b>, area in m², distance in km.</p>'
    },
    {
      id: '2',
      task: 'Compute the basic descriptive statistics of price, area and dist.',
      cmds: ['summarize price area dist'],
      menu: [menu.sum('price area dist')],
      explain: ['number of observations, mean, standard deviation, minimum and maximum'],
      questions: [
        { q: 'Mean price of an apartment in thousand EUR (2 decimal places):', type: 'num', value: 180.25, tol: 0.005, unit: 'thousand EUR', why: 'Mean of price = 180.25.' },
        { q: 'Which variable varies most relative to its mean (standard deviation / mean)?', type: 'choice', opts: ['dist', 'area', 'price'], correct: 0, why: 'dist: 3.39 / 5.89 = 0.57; area: 24.5 / 78.1 = 0.31; price: 55.7 / 180.3 = 0.31.' }
      ],
      interp: '<p>The average apartment costs <b>180.25 thousand EUR</b>, has <b>78 m²</b> and is <b>5.9 km</b> from the centre. The standard deviation of price (55.67 thousand EUR) says how far prices typically are from the mean. Prices range from 85.4 to 277.3 thousand EUR.</p><p>To compare the variability of variables measured in different units, use the <b>coefficient of variation</b> (standard deviation / mean): distance varies most in relative terms (0.57), area and price about equally (0.31).</p>',
      wrong: ['Comparing the standard deviations of variables in different units (thousand EUR, m², km) directly.']
    },
    {
      id: '3',
      task: 'Draw a histogram of apartment prices with a normal density curve.',
      cmds: ['histogram price, normal'],
      menu: [menu.hist('price', 'tick ' + ui('Add normal-density plot') + ' on the tab ' + ui('Density plots'))],
      explain: ['a histogram (density) with the normal curve that has the same mean and standard deviation'],
      questions: [{ q: 'By default the y axis of the histogram shows …', type: 'choice', opts: ['the density (Density)', 'the number of apartments (Frequency)', 'percentages'], correct: 0, why: 'The density is the default, so that the bars can be compared with the normal curve.' }],
      interp: '<p>The bars show how often prices fall into each interval; the curve is a normal distribution with mean 180.25 and standard deviation 55.67. With 50 observations a histogram never matches the curve exactly – we only look for large departures (strong skewness, several peaks, outliers).</p>'
    },
    {
      id: '4',
      task: 'Compute the correlation matrix of price, area and dist and explain the direction and strength of the relationships.',
      cmds: ['correlate price area dist'],
      menu: [menu.corr('price area dist')],
      explain: ['Pearson correlation coefficients of every pair of variables'],
      questions: [
        { q: 'Correlation of price and area (4 decimal places):', type: 'num', value: 0.9469, tol: 0.00005, why: 'price × area = 0.9469.' },
        { q: 'The relationship between price and distance from the centre is …', type: 'choice', opts: ['negative and moderately strong', 'positive and strong', 'non-existent'], correct: 0, why: 'r = −0.4855.' }
      ],
      interp: '<p><b>price × area = 0.9469</b>: a strong positive linear relationship – larger apartments are much more expensive. <b>price × dist = −0.4855</b>: a moderately strong negative relationship – the farther from the centre, the lower the price on average. The correlation <b>area × dist = −0.28</b> shows that apartments farther from the centre tend to be a little smaller, so part of the negative link between price and distance may only be the effect of area. Only a regression with both variables can separate the two.</p>',
      wrong: ['Reading a correlation as cause and effect (“area causes the price”) – correlation only measures a linear association.']
    },
    {
      id: '5',
      task: 'Estimate by ordinary least squares the model price = b<sub>0</sub> + b<sub>1</sub>·area + b<sub>2</sub>·dist + b<sub>3</sub>·balcony + u and interpret the coefficients.',
      cmds: ['regress price area dist balcony'],
      menu: [menu.reg('price', 'area dist balcony')],
      explain: ['the first variable is the dependent one, the others are the explanatory variables'],
      questions: [
        { q: 'By how many thousand EUR does the price rise on average when the apartment is 1 m² larger (all else equal)? (3 decimal places)', type: 'num', value: 2.002, tol: 0.0006, unit: 'thousand EUR', why: 'Coef. of area = 2.001843.' },
        { q: 'With the same area and distance, an apartment with a balcony is on average …', type: 'choice', opts: ['about 7,739 EUR more expensive', 'about 7.74 EUR more expensive', 'about 7,739 EUR cheaper'], correct: 0, why: 'Coef. of balcony = 7.73868 thousand EUR.' },
        { q: 'What percentage of the variation in prices does the model explain (2 decimal places)?', type: 'num', value: 95.36, tol: 0.005, unit: '%', why: 'R-squared = 0.9536.' }
      ],
      interp: '<p>Estimated model: <b>price = 43.07 + 2.002·area − 3.948·dist + 7.739·balcony</b> (n = 50). Each coefficient holds <i>ceteris paribus</i> – with the other variables unchanged:</p><ul><li><b>area 2.002:</b> each extra m² raises the expected price by 2.002 thousand EUR, i.e. by about <b>2,002 EUR</b>.</li><li><b>dist −3.948:</b> each km farther from the centre lowers the expected price by about <b>3,948 EUR</b>.</li><li><b>balcony 7.739:</b> an apartment with a balcony is on average about <b>7,739 EUR</b> more expensive than an equally large one at the same distance without a balcony (a dummy variable shifts the intercept).</li><li><b>_cons 43.07:</b> the theoretical price of a 0 m² apartment in the centre without a balcony – outside the range of the data, so it has no economic meaning.</li></ul><p><b>R² = 0.9536:</b> the model explains 95.36 % of the variation in prices; adjusted R² = 0.9505 takes the number of variables into account. F(3, 46) = 314.89 with Prob &gt; F = 0.0000: the model is statistically significant as a whole.</p>',
      wrong: ['Reading the coefficient of area as 2 EUR – price is in thousand EUR.', 'Interpreting a coefficient without “all other variables unchanged”.']
    },
    {
      id: '6',
      task: 'Find the critical value of the t distribution (α = 5 %, two-sided test) and decide which variables are statistically significant.',
      cmds: ['display invttail(46, 0.025)'],
      menu: [null],
      explain: [E_DISP + '; degrees of freedom n − k − 1 = 50 − 3 − 1 = 46, α/2 = 0.025 in each tail'],
      questions: [
        { q: 't<sub>crit</sub> (4 decimal places):', type: 'num', value: 2.0129, tol: 0.00005, why: 'invttail(46, 0.025) = 2.0128956.' },
        { q: 'Is balcony statistically significant at α = 5 %?', type: 'choice', opts: ['yes, |2.20| > 2.0129 (p = 0.033)', 'no, p = 0.033 > 0.025'], correct: 0, why: 'P>|t| is already the two-sided p-value; compare it with α = 0.05.' }
      ],
      interp: '<p>For each coefficient <b>H<sub>0</sub>: b<sub>j</sub> = 0</b>, <b>H<sub>1</sub>: b<sub>j</sub> ≠ 0</b>; t<sub>crit</sub> = <b>2.0129</b>.</p><p><b>area</b> (t = 26.61) and <b>dist</b> (t = −7.25): |t| &gt; 2.0129 → we reject H<sub>0</sub>, both variables are statistically significant. <b>balcony</b>: t = 2.20 &gt; 2.0129 (p = 0.033 &lt; 0.05) → we reject H<sub>0</sub>, the balcony is significant at the 5 % level but not at 1 %. The 95 % confidence interval gives the same decision: for balcony it is (0.66; 14.82) and does not contain zero.</p>',
      wrong: ['Comparing P>|t| with α/2 – the output already gives the two-sided p-value.']
    },
    {
      id: '7',
      task: 'Use a t test to check whether the mean price of apartments with and without a balcony differs (equal variances). Compare the result with the coefficient of balcony in the model.',
      cmds: ['ttest price, by(balcony)'],
      menu: [{ path: M.TTEST, tab: 'Main', fields: [['Two-sample using groups', true], ['Variable name', 'price'], ['Group variable name', 'balcony']] }],
      explain: ['a two-sample t test of the difference between the means of two groups'],
      questions: [
        { q: 'p-value of the two-sided test (Ha: diff != 0, 4 decimal places):', type: 'num', value: 0.7935, tol: 0.00005, why: 'Pr(|T| > |t|) = 0.7935.' },
        { q: 'Why is the balcony not significant in the t test but significant in the regression?', type: 'choice', opts: ['the t test ignores the area and the distance of the apartments', 'the t test is more precise', 'the regression is wrong'], correct: 0, why: 'The regression compares apartments with the same area and distance.' }
      ],
      interp: '<p><b>H<sub>0</sub>: μ<sub>0</sub> = μ<sub>1</sub></b> (the mean price of apartments without and with a balcony is the same), <b>H<sub>1</sub>: μ<sub>0</sub> ≠ μ<sub>1</sub></b>. The difference of the means is only −4.20 thousand EUR, t = −0.26 and p = 0.7935 &gt; 0.05 → <b>we do not reject H<sub>0</sub></b>: the group means alone do not differ significantly.</p><p>In the regression, however, the balcony is significant (+7.74 thousand EUR). The difference is in <b>what is compared</b>: the t test compares all apartments with a balcony with all those without, and these also differ in area and location – the large spread of prices (sd ≈ 56) hides the small effect of a balcony. The regression compares apartments with the same area and distance, so it isolates the effect of the balcony.</p>'
    },
    {
      id: '8',
      task: 'According to the model, what is the expected price of a 70 m² apartment 3 km from the centre with a balcony?',
      cmds: ['display _b[_cons] + _b[area]*70 + _b[dist]*3 + _b[balcony]*1'],
      menu: [null],
      explain: [E_DISP + '; <code>_b[x]</code> is the estimated coefficient of variable x from the last model'],
      questions: [{ q: 'Expected price in thousand EUR (2 decimal places):', type: 'num', value: 179.09, tol: 0.005, unit: 'thousand EUR', why: '43.067 + 2.0018·70 − 3.9476·3 + 7.7387 = 179.09.' }],
      interp: '<p>Plugging into the estimated model: 43.067 + 2.0018 · 70 − 3.9476 · 3 + 7.7387 · 1 = <b>179.09</b> thousand EUR, i.e. about <b>179,100 EUR</b>. This is a <b>point prediction</b> – the average price of such apartments according to the model; the price of one particular apartment typically differs from it by about the Root MSE (12.38 thousand EUR).</p>'
    },
    {
      id: '9',
      task: 'Create the fitted values and the residuals, and draw a scatter plot of price against area with the regression line.',
      cmds: ['predict yhat, xb', 'predict ehat, resid', 'twoway (scatter price area) (lfit price area)'],
      menu: [menu.pred('yhat', 'Linear prediction (xb)'), menu.pred('ehat', 'Residuals (equation-level scores)'), menu.fitplot('price', 'area')],
      explain: ['fitted values ŷ from the last model', 'residuals e = price − ŷ', 'a scatter plot and the line of the simple regression of price on area'],
      questions: [{ q: 'What is the mean of the residuals ehat?', type: 'choice', opts: ['0 (up to rounding)', 'the Root MSE', 'the mean price'], correct: 0, why: 'With OLS and a constant the residuals sum to zero.' }],
      interp: '<p>The points lie close to the line – area alone explains most of the differences in prices (r² = 0.9469² ≈ 0.90). The line in the graph, however, is the <b>simple regression</b> of price on area, not the whole model of task 5: that one also has distance and the balcony, and so a different slope (2.002 in the model, 2.151 in the simple regression – without distance, area also picks up part of the effect of location). The residuals <i>ehat</i> are the differences between the actual and the fitted prices; their mean is zero.</p>'
    }
  ]
};
module.exports = { ex };
