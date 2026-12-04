window.normalizePlanetSixAnswer = (value) => String(value).toLowerCase().replace(/\s+/g, '');

window.planetSixStations = [
    {
        title: 'Solve Inequalities by Substitution', mission: 'Solution Tester',
        quiz: [
            ['Checkpoint: For x + 5 > 12, test x = 6, 7, and 8. Which number makes it true?', '8'],
            ['Checkpoint: For 3n <= 18, test n = 6, 7, and 8. Which number makes it true?', '6'],
            ['Checkpoint: For y - 4 < 9, test y = 12, 13, and 14. Which number makes it true?', '12'],
            ['Checkpoint: For 24 / m >= 6, test m = 4, 6, and 8. Which number makes it true?', '4']
        ],
        practice: [
            ['For x + 3 > 9, which works: 5, 6, or 7?', '7'],
            ['For 2n <= 10, which works: 5, 6, or 7?', '5'],
            ['For y - 2 < 5, which works: 6, 7, or 8?', '6'],
            ['For 18 / m >= 6, which works: 3, 4, or 6?', '3']
        ]
    },
    {
        title: 'Read & Write Inequalities', mission: 'Keyword Translator',
        quiz: [
            ["Checkpoint: Write an inequality for 'A number x is at least 15' (use <= or >=).", 'x >= 15'],
            ["Checkpoint: Write an inequality for 'A number n is fewer than 9'.", 'n < 9'],
            ["Checkpoint: Write an inequality for 'The cost c is at most 25 dollars' (use <= or >=).", 'c <= 25'],
            ["Checkpoint: Write an inequality for 'The height h is more than 48 inches'.", 'h > 48']
        ],
        practice: [
            ['A number x is at least 12. Write the inequality.', 'x >= 12'],
            ['A number n is fewer than 5. Write the inequality.', 'n < 5'],
            ['A cost c is at most 30. Write the inequality.', 'c <= 30'],
            ['A height h is more than 40. Write the inequality.', 'h > 40']
        ]
    },
    {
        title: 'Graph Inequalities on a Number Line', mission: 'Number Line Grapher',
        quiz: [
            ['Checkpoint: For x > 7, do you use an open or closed circle at 7? (Type open or closed)', 'open'],
            ['Checkpoint: For m <= 10, do you shade left or right from 10? (Type left or right)', 'left'],
            ['Checkpoint: For y >= 4, do you use an open or closed circle at 4? (Type open or closed)', 'closed'],
            ['Checkpoint: A graph has an open circle at 12 and shades to the right. Write the inequality using x.', 'x > 12']
        ],
        practice: [
            ['For x < 3, use an open or closed circle?', 'open'],
            ['For x >= 5, shade left or right?', 'right'],
            ['For x <= 8, use an open or closed circle?', 'closed'],
            ['A closed circle at 2 shades left. Write the inequality using x.', 'x <= 2']
        ]
    },
    {
        title: 'Independent & Dependent Variables', mission: 'Variable Detective',
        quiz: [
            ['Checkpoint: In y = 6x, which variable is the independent variable? (Type x or y)', 'x'],
            ['Checkpoint: You earn $10 per hour (h) for total pay (p). Which variable is dependent? (Type h or p)', 'p'],
            ['Checkpoint: In d = 55t (distance and time), which variable is the input? (Type d or t)', 't'],
            ['Checkpoint: In y = x + 9, which variable is the dependent output? (Type x or y)', 'y']
        ],
        practice: [
            ['In y = 4x, which variable is the input?', 'x'],
            ['In c = 5t, the cost c depends on tickets t. Which is dependent?', 'c'],
            ['In d = 60t, which is the independent variable?', 't'],
            ['In y = x + 2, which variable is the output?', 'y']
        ]
    },
    {
        title: 'Equations in Two Variables Tables', mission: 'Function Machine',
        quiz: [
            ['Checkpoint: Use y = 3x + 2. Find y when x = 4.', '14'],
            ['Checkpoint: Use y = 5x. Find y when x = 7.', '35'],
            ['Checkpoint: Use y = x + 12. Find x when y = 20.', '8'],
            ['Checkpoint: Use y = 4x - 1. Find y when x = 5.', '19']
        ],
        practice: [
            ['Function machine: y = 2x + 1. Put in x = 3. What is y?', '7'],
            ['Function machine: y = 4x. Put in x = 6. What is y?', '24'],
            ['Function machine: y = x + 5. If y = 13, what is x?', '8'],
            ['Function machine: y = 3x - 2. Put in x = 4. What is y?', '10']
        ]
    },
    {
        title: 'Tables, Graphs & Equations', mission: 'Graph Matcher',
        quiz: [
            ['Checkpoint: A table has pairs (1, 6), (2, 12), and (3, 18). Write the equation starting with y =', 'y = 6x'],
            ['Checkpoint: Does the point (3, 11) lie on the graph of y = 2x + 5? (Type yes or no)', 'yes'],
            ['Checkpoint: A table has pairs (2, 7), (4, 9), and (6, 11). Write the equation starting with y =', 'y = x + 5'],
            ['Checkpoint: For y = 4x, what is the y-coordinate when x = 6?', '24']
        ],
        practice: [
            ['Pairs (1, 3), (2, 6), (3, 9): write the equation starting with y =', 'y = 3x'],
            ['Is (2, 7) on y = 2x + 3? Type yes or no.', 'yes'],
            ['Pairs (1, 5), (2, 6), (3, 7): write the equation starting with y =', 'y = x + 4'],
            ['For y = 5x, what is y when x = 4?', '20']
        ]
    },
    {
        title: 'Real-World Equation & Inequality Scenarios', mission: 'Word Problem Mission',
        quiz: [
            ['Checkpoint: You need at least 50 points (p) to win. Write the inequality.', 'p >= 50'],
            ['Checkpoint: Tickets cost $8 each. Write an equation for total cost c for t tickets (start with c =).', 'c = 8t'],
            ['Checkpoint: Using c = 8t, how much do 6 tickets cost? (Number only)', '48'],
            ['Checkpoint: A backpack holds at most 15 pounds (w). Write the inequality.', 'w <= 15']
        ],
        practice: [
            ['You need at least 20 points p. Write the inequality.', 'p >= 20'],
            ['Tickets cost $6 each. Write cost c for t tickets, starting with c =', 'c = 6t'],
            ['Using c = 6t, find the cost of 4 tickets. Number only.', '24'],
            ['A bag holds at most 10 pounds w. Write the inequality.', 'w <= 10']
        ]
    },
    {
        title: 'Unit 6 Boss Review', mission: 'Unit 6 Review Challenge',
        quiz: [
            ['Checkpoint: Test k = 5 in 2k + 3 > 13. Does it make the inequality true? (Type yes or no)', 'no'],
            ["Checkpoint: Write an inequality for 'No more than 30 students s in a room' (use <= or >=).", 's <= 30'],
            ['Checkpoint: Use y = 7x - 3. Find y when x = 3.', '18'],
            ['Checkpoint: For x <= 8, is 8 included in the solution set? (Type yes or no)', 'yes']
        ],
        practice: [
            ['Test k = 4 in 2k + 1 > 9. Is it true? Type yes or no.', 'no'],
            ['No more than 25 students s: write the inequality.', 's <= 25'],
            ['Use y = 5x - 2. Find y when x = 3.', '13'],
            ['For x < 7, is 7 included? Type yes or no.', 'no']
        ]
    },
    {
        title: 'Math Song Studio', mission: 'Math Song Studio',
        quiz: [
            ['Checkpoint: Which math operation undoes addition when solving an equation?', 'subtraction'],
            ['Checkpoint: Which math operation undoes multiplication when solving an equation?', 'division'],
            ["Checkpoint: What symbol means 'less than or equal to'? (Type <= or >=)", '<='],
            ['Checkpoint: What do we call a letter like x or y that stands for an unknown number?', 'variable']
        ]
    },
    {
        title: 'Unit 6 Final Boss Escape', mission: 'Final Boss Escape',
        quiz: [
            ['Checkpoint: Find the smallest whole number n that makes n + 6 > 14 true.', '9'],
            ['Checkpoint: Table lock: If y = 9x and y = 63, what is x?', '7'],
            ['Checkpoint: Number line lock: A closed circle at 11 pointing left represents which inequality for x?', 'x <= 11'],
            ['Checkpoint: Final airlock code: For y = 3x + 4, find y when x = 8.', '28']
        ],
        practice: [
            ['Find the smallest whole number n that makes n + 3 > 8 true.', '6'],
            ['Table lock: If y = 8x and y = 48, what is x?', '6'],
            ['Number line lock: A closed circle at 6 points left. Write the inequality for x.', 'x <= 6'],
            ['Airlock code: For y = 2x + 3, find y when x = 7.', '17']
        ]
    }
];
