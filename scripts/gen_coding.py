"""Generates src/data/coding.json and verifies every exercise by running it.

Run from the repo root:  python3 -I scripts/gen_coding.py src/data/coding.json

- predict: the snippet is executed and its stdout must equal the answer.
- fill:    the blank (____) is replaced by the answer and every accepted variant, then tests run.
- write:   the reference solution runs against tests.
- choice:  the answer must be one of the options, and options must be unique.

All exercises are original, organized by Cracking the Coding Interview chapter order.
"""

import contextlib
import io
import json
import sys
import textwrap

NODE = """
class Node:
    def __init__(self, val, next=None):
        self.val, self.next = val, next

def build(values):
    head = None
    for v in reversed(values):
        head = Node(v, head)
    return head

def to_list(head):
    out = []
    while head:
        out.append(head.val)
        head = head.next
    return out
"""

TREE = """
class TreeNode:
    def __init__(self, val, left=None, right=None):
        self.val, self.left, self.right = val, left, right
"""


def code(s: str) -> str:
    return textwrap.dedent(s).strip("\n")


EXERCISES = [
    # ---------------------------------------------------------------- Big O
    dict(
        id="bo-01-nested-loops", chapter="Big O", topic="Counting nested loops", kind="choice",
        title="Time complexity of a triangle loop",
        prompt="What is the time complexity of this function in terms of `n`?",
        code=code("""
            def count_pairs(n):
                count = 0
                for i in range(n):
                    for j in range(i, n):
                        count += 1
                return count
        """),
        options=["O(n)", "O(n log n)", "O(n^2)", "O(2^n)"], answer="O(n^2)",
        hint="Add up how many times the inner loop runs for i = 0, 1, 2, ...",
        explanation="The inner loop runs n, n-1, ..., 1 times: about n^2/2 steps in total. Constants are dropped, so it's O(n^2).",
    ),
    dict(
        id="bo-02-halving", chapter="Big O", topic="Halving loops", kind="predict",
        title="How many times can you halve 16?",
        prompt="What does this print?",
        code=code("""
            n = 16
            steps = 0
            while n > 1:
                n //= 2
                steps += 1
            print(steps)
        """),
        answer="4",
        hint="16 → 8 → 4 → 2 → 1. Count the arrows.",
        explanation="Each pass halves n, so the loop runs log2(n) times. Any loop that halves (or doubles) its way to the end is O(log n), which is why binary search is fast.",
    ),
    dict(
        id="bo-03-list-membership", chapter="Big O", topic="Hidden costs of `in`", kind="choice",
        title="A loop with a hidden inner loop",
        prompt="`seen` is a list that grows to `n` items. What is the overall time complexity?",
        code=code("""
            def has_duplicate(nums):
                seen = []
                for x in nums:
                    if x in seen:
                        return True
                    seen.append(x)
                return False
        """),
        options=["O(n)", "O(n log n)", "O(n^2)", "O(1)"], answer="O(n^2)",
        hint="How does Python answer `x in some_list`?",
        explanation="`x in seen` scans the list, which is O(n) on its own, and it runs inside a loop of n items: O(n^2). The same check on a set is O(1) on average.",
    ),
    dict(
        id="bo-04-set-fix", chapter="Big O", topic="Choosing the right container", kind="fill",
        title="Make the duplicate check O(n)",
        prompt="Fill in the blank so membership checks are O(1) on average and the function runs in O(n).",
        code=code("""
            def has_duplicate(nums):
                seen = ____
                for x in nums:
                    if x in seen:
                        return True
                    seen.add(x)
                return False
        """),
        answer="set()", accepted=[],
        tests=code("""
            assert has_duplicate([1, 2, 3, 1]) is True
            assert has_duplicate([1, 2, 3]) is False
            assert has_duplicate([]) is False
        """),
        hint="`{}` looks right but creates something else.",
        explanation="`set()` creates an empty set with O(1) average `in` and `add`. Careful: `{}` is an empty dict, not a set.",
    ),
    dict(
        id="bo-05-two-inputs", chapter="Big O", topic="Different inputs, different variables", kind="choice",
        title="Two lists, two sizes",
        prompt="`a` has `n` items and `b` has `m` items. What is the time complexity?",
        code=code("""
            def common(a, b):
                lookup = set(b)
                return [x for x in a if x in lookup]
        """),
        options=["O(n)", "O(n * m)", "O(n + m)", "O(n^2)"], answer="O(n + m)",
        hint="Building the set walks one list; the comprehension walks the other.",
        explanation="Building `set(b)` is O(m) and the comprehension is O(n) with O(1) lookups, so the total is O(n + m). With two inputs, keep both variables instead of calling everything n.",
    ),
    # ---------------------------------------------------------- Arrays and Strings
    dict(
        id="as-01-two-sum-pattern", chapter="Arrays and Strings", topic="Hash map lookups", kind="choice",
        title="Pick the pattern: pair that sums to a target",
        prompt="Given an unsorted list of numbers and a target, return the indices of two numbers that add up to the target, in a single pass. Which approach fits best?",
        options=[
            "Hash map from value to index, checking target - x as you go",
            "Two pointers from both ends",
            "Sliding window",
            "Binary search for each element",
        ],
        answer="Hash map from value to index, checking target - x as you go",
        hint="The list isn't sorted, and you need original indices.",
        explanation="A dict of values seen so far lets you check for `target - x` in O(1), so one pass is O(n). Two pointers needs a sorted list, which would lose the original indices.",
    ),
    dict(
        id="as-02-palindrome", chapter="Arrays and Strings", topic="Two pointers", kind="fill",
        title="Two pointers meeting in the middle",
        prompt="Fill in the loop condition so this checks whether `s` is a palindrome.",
        code=code("""
            def is_palindrome(s):
                left, right = 0, len(s) - 1
                while ____:
                    if s[left] != s[right]:
                        return False
                    left += 1
                    right -= 1
                return True
        """),
        answer="left < right", accepted=["left <= right", "right > left"],
        tests=code("""
            for word, expected in [("racecar", True), ("abba", True), ("abca", False), ("", True), ("a", True)]:
                assert is_palindrome(word) is expected, word
        """),
        hint="Stop once the pointers meet or cross.",
        explanation="`left < right` stops when the pointers meet. `left <= right` also works (the middle character is compared with itself), but `<` does one less step.",
    ),
    dict(
        id="as-03-slicing", chapter="Arrays and Strings", topic="Slicing and sets", kind="predict",
        title="Slices, reversal and unique letters",
        prompt="What does this print?",
        code=code("""
            s = "interview"
            print(s[::-1][:3], s[2:5], len(set(s)))
        """),
        answer="wei ter 7",
        hint="`s[a:b]` includes index a but not b. Indexes start at 0.",
        explanation="Reversed, \"interview\" is \"weivretni\", so the first three letters are \"wei\". `s[2:5]` is indexes 2, 3 and 4: \"ter\". The unique letters are i, n, t, e, r, v, w: 7.",
    ),
    dict(
        id="as-04-window-pattern", chapter="Arrays and Strings", topic="Sliding window", kind="choice",
        title="Pick the pattern: longest substring without repeats",
        prompt="Find the length of the longest substring with no repeated characters in O(n). Which approach fits best?",
        options=[
            "Sliding window that shrinks from the left when a repeat appears",
            "Sort the characters, then scan",
            "Check every substring with two nested loops",
            "Stack of characters",
        ],
        answer="Sliding window that shrinks from the left when a repeat appears",
        hint="The answer is a contiguous range that grows and shrinks.",
        explanation="A window [left, right] with a set (or last-seen dict) grows to the right and shrinks from the left on a repeat. Each index enters and leaves once, so it's O(n). Nested loops would be O(n^2) or worse.",
    ),
    dict(
        id="as-05-anagram", chapter="Arrays and Strings", topic="Counting with a hash map", kind="write",
        title="Write is_anagram",
        prompt="Write `is_anagram(a, b)` that returns `True` if `b` is a rearrangement of the letters in `a`. Aim for O(n) time.",
        answer=code("""
            from collections import Counter

            def is_anagram(a, b):
                return len(a) == len(b) and Counter(a) == Counter(b)
        """),
        tests=code("""
            assert is_anagram("listen", "silent")
            assert not is_anagram("rat", "car")
            assert not is_anagram("aab", "ab")
            assert is_anagram("", "")
        """),
        hint="Count characters in each string, then compare the counts.",
        explanation="Counting characters is O(n), and comparing two Counters is O(k) for k distinct letters. Sorting both strings also works, in O(n log n).",
    ),
    dict(
        id="as-06-join", chapter="Arrays and Strings", topic="Building strings", kind="predict",
        title="Building a string with join",
        prompt="What does this print?",
        code=code("""
            parts = []
            for i in range(3):
                parts.append(str(i) * 2)
            print("-".join(parts))
        """),
        answer="00-11-22",
        hint="`\"1\" * 2` repeats the string.",
        explanation="Each part is the digit repeated twice, and `\"-\".join` puts a dash between the parts. Collecting pieces in a list and joining once is O(n). Repeated `+=` on strings can copy the whole string each time.",
    ),
    dict(
        id="as-07-first-unique-bug", chapter="Arrays and Strings", topic="Off-by-one errors", kind="choice",
        title="Find the bug: first unique character",
        prompt="This should return the index of the first character that appears exactly once, or -1. Which line has the bug?",
        code=code("""
            def first_unique(s):
                counts = {}
                for ch in s:
                    counts[ch] = counts.get(ch, 0) + 1
                for i in range(1, len(s)):
                    if counts[s[i]] == 1:
                        return i
                return -1
        """),
        options=[
            "counts = {}",
            "counts[ch] = counts.get(ch, 0) + 1",
            "for i in range(1, len(s)):",
            "return -1",
        ],
        answer="for i in range(1, len(s)):",
        hint="Try it on \"abb\".",
        explanation="`range(1, len(s))` skips index 0, so `first_unique(\"abb\")` returns -1 instead of 0. Use `range(len(s))`, or `for i, ch in enumerate(s)`.",
    ),
    # ---------------------------------------------------------- Linked Lists
    dict(
        id="ll-01-middle-pattern", chapter="Linked Lists", topic="Fast and slow pointers", kind="choice",
        title="Pick the pattern: middle of a linked list",
        prompt="Find the middle node of a singly linked list in one pass, without knowing its length. Which approach fits?",
        options=[
            "Fast and slow pointers: one moves two steps, the other one step",
            "Store all nodes in a list and index the middle",
            "Recursion to the end, then count back",
            "Reverse the list first",
        ],
        answer="Fast and slow pointers: one moves two steps, the other one step",
        hint="If one runner is twice as fast, where is the slow one when the fast one finishes?",
        explanation="When the fast pointer reaches the end, the slow pointer has gone half as far. One pass and O(1) memory. A list of nodes also works, but uses O(n) memory.",
    ),
    dict(
        id="ll-02-reverse", chapter="Linked Lists", topic="Reversing pointers", kind="fill",
        title="Reverse a linked list in place",
        prompt="Fill in the blank to reverse the list and return the new head.",
        code=code("""
            def reverse(head):
                prev = None
                while head:
                    nxt = head.next
                    head.next = ____
                    prev = head
                    head = nxt
                return prev
        """),
        answer="prev", accepted=[],
        setup=NODE,
        tests=code("""
            assert to_list(reverse(build([1, 2, 3]))) == [3, 2, 1]
            assert to_list(reverse(build([7]))) == [7]
            assert reverse(None) is None
        """),
        hint="Each node should point back at the node before it.",
        explanation="Point the current node back at `prev`, then move both pointers forward. Saving `nxt` first is what keeps you from losing the rest of the list.",
    ),
    dict(
        id="ll-03-runner", chapter="Linked Lists", topic="Fast and slow pointers", kind="predict",
        title="Where does the slow pointer stop?",
        prompt="What does this print?",
        code=code("""
            class Node:
                def __init__(self, val, next=None):
                    self.val, self.next = val, next

            head = Node(1, Node(2, Node(3, Node(4, Node(5)))))
            slow = fast = head
            while fast and fast.next:
                slow, fast = slow.next, fast.next.next
            print(slow.val)
        """),
        answer="3",
        hint="Track (slow, fast) after each loop: (2, 3), then ...",
        explanation="After one step slow is at 2 and fast at 3; after two, slow is at 3 and fast at 5. Fast has no next, so the loop stops with slow on the middle node, 3.",
    ),
    dict(
        id="ll-04-cycle-pattern", chapter="Linked Lists", topic="Cycle detection", kind="choice",
        title="Pick the pattern: does the list loop?",
        prompt="Detect whether a singly linked list has a cycle using O(1) extra memory. Which approach fits?",
        options=[
            "Keep a set of visited nodes",
            "Fast and slow pointers that meet if there is a loop",
            "Sort the node values and look for repeats",
            "Count nodes until you reach None",
        ],
        answer="Fast and slow pointers that meet if there is a loop",
        hint="One of these needs memory proportional to the list; one never finishes on a loop.",
        explanation="In a loop, the fast pointer gains one step per move and must land on the slow one (Floyd's algorithm). A visited set works too, but needs O(n) memory, and counting to None never ends on a cycle.",
    ),
    dict(
        id="ll-05-remove", chapter="Linked Lists", topic="Dummy head", kind="write",
        title="Write remove_value",
        prompt="Write `remove_value(head, target)` that removes every node whose `val` equals `target` and returns the new head. Nodes have `val` and `next`. A dummy node in front of the head avoids special cases.",
        answer=code("""
            def remove_value(head, target):
                dummy = Node(0, head)
                cur = dummy
                while cur.next:
                    if cur.next.val == target:
                        cur.next = cur.next.next
                    else:
                        cur = cur.next
                return dummy.next
        """),
        setup=NODE,
        tests=code("""
            assert to_list(remove_value(build([1, 2, 1, 3]), 1)) == [2, 3]
            assert to_list(remove_value(build([4, 4]), 4)) == []
            assert to_list(remove_value(build([1, 2]), 9)) == [1, 2]
            assert remove_value(None, 1) is None
        """),
        hint="Look at `cur.next` instead of `cur`, so you can unlink a node without going back.",
        explanation="The dummy node means the real head is never a special case. Only advance `cur` when you keep the next node; otherwise two matches in a row are missed.",
    ),
    # ---------------------------------------------------------- Stacks and Queues
    dict(
        id="sq-01-brackets-pattern", chapter="Stacks and Queues", topic="Stacks", kind="choice",
        title="Pick the pattern: balanced brackets",
        prompt="Check whether a string like `([]{})` has balanced brackets. Which data structure fits?",
        options=["Stack", "Queue", "Heap", "Sorted list"],
        answer="Stack",
        hint="The most recently opened bracket must close first.",
        explanation="Last opened, first closed is exactly last-in, first-out. Push openers, and on a closer pop and check it matches.",
    ),
    dict(
        id="sq-02-deque", chapter="Stacks and Queues", topic="Queues with deque", kind="fill",
        title="Take from the front of a queue in O(1)",
        prompt="Fill in the method name that removes and returns the front item in O(1).",
        code=code("""
            from collections import deque

            queue = deque([1, 2, 3])
            queue.append(4)
            first = queue.____()
        """),
        answer="popleft", accepted=[],
        tests=code("""
            assert first == 1
            assert list(queue) == [2, 3, 4]
        """),
        hint="`pop()` takes from the right end.",
        explanation="`deque.popleft()` is O(1). With a plain list, `list.pop(0)` shifts every remaining item, which is O(n).",
    ),
    dict(
        id="sq-03-stack", chapter="Stacks and Queues", topic="Stacks with lists", kind="predict",
        title="Push, pop, push",
        prompt="What does this print?",
        code=code("""
            stack = []
            for ch in "abc":
                stack.append(ch)
            stack.pop()
            stack.append("d")
            print("".join(stack), stack[-1])
        """),
        answer="abd d",
        hint="`pop()` removes the last item pushed.",
        explanation="After pushing a, b, c, `pop()` removes c. Pushing d gives [a, b, d], and `stack[-1]` peeks at the top without removing it.",
    ),
    dict(
        id="sq-04-monotonic-pattern", chapter="Stacks and Queues", topic="Monotonic stack", kind="choice",
        title="Pick the pattern: next warmer day",
        prompt="For each day's temperature, find how many days you wait until a warmer day, in O(n). Which approach fits?",
        options=[
            "Monotonic stack of indices with decreasing temperatures",
            "For each day, scan forward until a warmer one",
            "Sort the temperatures",
            "Min-heap of temperatures",
        ],
        answer="Monotonic stack of indices with decreasing temperatures",
        hint="Days still waiting for a warmer day form a decreasing sequence.",
        explanation="Keep indices of days still waiting. A warmer day pops every cooler day on the stack and fills in their answer. Each index is pushed and popped once, so it's O(n). Scanning forward is O(n^2).",
    ),
    dict(
        id="sq-05-balanced", chapter="Stacks and Queues", topic="Stacks", kind="write",
        title="Write is_balanced",
        prompt="Write `is_balanced(s)` that returns `True` when the brackets `()`, `[]` and `{}` in `s` are balanced. Ignore all other characters.",
        answer=code("""
            def is_balanced(s):
                pairs = {")": "(", "]": "[", "}": "{"}
                stack = []
                for ch in s:
                    if ch in "([{":
                        stack.append(ch)
                    elif ch in pairs:
                        if not stack or stack.pop() != pairs[ch]:
                            return False
                return not stack
        """),
        tests=code("""
            assert is_balanced("([]{})")
            assert is_balanced("a(b)c")
            assert not is_balanced("(]")
            assert not is_balanced("((")
            assert not is_balanced(")")
            assert is_balanced("")
        """),
        hint="A dict from closer to opener keeps the matching short. Check the stack at the end too.",
        explanation="Push openers; on a closer, the stack must be non-empty and its top must match. At the end, leftover openers mean unbalanced. O(n) time, O(n) space.",
    ),
    # ---------------------------------------------------------- Trees and Graphs
    dict(
        id="tg-01-bfs-pattern", chapter="Trees and Graphs", topic="Breadth-first search", kind="choice",
        title="Pick the pattern: fewest moves on a grid",
        prompt="Find the fewest moves from the start to the exit on a grid with walls, where every move costs the same. Which approach fits?",
        options=["Breadth-first search", "Depth-first search", "Dijkstra with a heap", "Binary search"],
        answer="Breadth-first search",
        hint="Which search explores everything 1 move away before anything 2 moves away?",
        explanation="BFS visits cells in order of distance, so the first time it reaches the exit is the shortest path. DFS can find a path, not the shortest one. Dijkstra works but is only needed when moves have different costs.",
    ),
    dict(
        id="tg-02-depth", chapter="Trees and Graphs", topic="Recursion on trees", kind="fill",
        title="Maximum depth of a binary tree",
        prompt="Fill in the return value so this returns the number of nodes on the longest root-to-leaf path.",
        code=code("""
            def max_depth(node):
                if node is None:
                    return 0
                return ____
        """),
        answer="1 + max(max_depth(node.left), max_depth(node.right))",
        accepted=["max(max_depth(node.left), max_depth(node.right)) + 1", "1 + max(max_depth(node.right), max_depth(node.left))", "max(max_depth(node.right), max_depth(node.left)) + 1"],
        setup=TREE,
        tests=code("""
            assert max_depth(None) == 0
            assert max_depth(TreeNode(1)) == 1
            assert max_depth(TreeNode(1, TreeNode(2, TreeNode(3)), TreeNode(4))) == 3
        """),
        hint="This node counts as 1, plus the deeper of its two subtrees.",
        explanation="Each node adds 1 to the deeper of its subtrees; an empty tree has depth 0. That's the template for most tree recursion: handle None, combine the children's answers.",
    ),
    dict(
        id="tg-03-bfs-order", chapter="Trees and Graphs", topic="Breadth-first search", kind="predict",
        title="BFS visiting order",
        prompt="What does this print?",
        code=code("""
            from collections import deque

            graph = {"A": ["B", "C"], "B": ["D"], "C": ["D", "E"], "D": [], "E": []}
            seen, order = {"A"}, []
            queue = deque(["A"])
            while queue:
                node = queue.popleft()
                order.append(node)
                for nxt in graph[node]:
                    if nxt not in seen:
                        seen.add(nxt)
                        queue.append(nxt)
            print(" ".join(order))
        """),
        answer="A B C D E",
        hint="BFS finishes each level before the next. D is reached from B first.",
        explanation="A is visited first; then its neighbors B and C; then D (added once, from B) and E. Marking nodes as seen when they're queued, not when they're visited, stops D being queued twice.",
    ),
    dict(
        id="tg-04-topo-pattern", chapter="Trees and Graphs", topic="Topological sort", kind="choice",
        title="Pick the pattern: course order",
        prompt="Given courses and their prerequisites, find an order in which to take them all (or report that it's impossible). Which approach fits?",
        options=[
            "Topological sort: repeatedly take courses with no remaining prerequisites",
            "Sort courses alphabetically",
            "Binary search on the number of courses",
            "Breadth-first search from course 0 only",
        ],
        answer="Topological sort: repeatedly take courses with no remaining prerequisites",
        hint="Prerequisites form a directed graph.",
        explanation="Topological sort (Kahn's algorithm) keeps taking nodes with no incoming edges. If some courses are never freed, there's a cycle and no valid order exists. O(V + E).",
    ),
    dict(
        id="tg-05-valid-bst", chapter="Trees and Graphs", topic="Binary search trees", kind="write",
        title="Write is_valid_bst",
        prompt="Write `is_valid_bst(node)` that returns `True` if the tree is a valid binary search tree: every value in a left subtree is smaller than the node, every value in a right subtree larger. Nodes have `val`, `left` and `right`.",
        answer=code("""
            def is_valid_bst(node, low=float("-inf"), high=float("inf")):
                if node is None:
                    return True
                if not low < node.val < high:
                    return False
                return is_valid_bst(node.left, low, node.val) and is_valid_bst(node.right, node.val, high)
        """),
        setup=TREE,
        tests=code("""
            assert is_valid_bst(TreeNode(2, TreeNode(1), TreeNode(3)))
            assert not is_valid_bst(TreeNode(5, TreeNode(1), TreeNode(4, TreeNode(3), TreeNode(6))))
            assert not is_valid_bst(TreeNode(5, TreeNode(4), TreeNode(6, TreeNode(3), TreeNode(7))))
            assert is_valid_bst(None)
        """),
        hint="Checking only a node's direct children isn't enough. Pass down the allowed range.",
        explanation="Each node must sit inside a (low, high) range set by its ancestors. A common mistake compares a node only with its children, which misses a small value deep in a right subtree.",
    ),
    dict(
        id="tg-06-inorder", chapter="Trees and Graphs", topic="Tree traversals", kind="predict",
        title="In-order traversal of a BST",
        prompt="What does this print?",
        code=code("""
            class TreeNode:
                def __init__(self, val, left=None, right=None):
                    self.val, self.left, self.right = val, left, right

            def inorder(n):
                return inorder(n.left) + [n.val] + inorder(n.right) if n else []

            root = TreeNode(4, TreeNode(2, TreeNode(1), TreeNode(3)), TreeNode(6))
            print(inorder(root))
        """),
        answer="[1, 2, 3, 4, 6]",
        hint="In-order means: left subtree, node, right subtree.",
        explanation="In-order traversal of a binary search tree visits values in sorted order, a handy check that a tree really is a BST.",
    ),
    # ---------------------------------------------------------- Bit Manipulation
    dict(
        id="bm-01-operators", chapter="Bit Manipulation", topic="Bitwise operators", kind="predict",
        title="Four bitwise operations on 12",
        prompt="What does this print? (12 is `0b1100`.)",
        code=code("""
            x = 12
            print(x & (x - 1), x >> 2, x & 1, bin(x ^ 5))
        """),
        answer="8 3 0 0b1001",
        hint="Write 11 and 5 in binary, then work column by column.",
        explanation="`12 & 11` is 1100 & 1011 = 1000 = 8: `x & (x - 1)` clears the lowest set bit. `12 >> 2` is 3. `12 & 1` is 0 because 12 is even. `12 ^ 5` is 1100 ^ 0101 = 1001.",
    ),
    dict(
        id="bm-02-get-bit", chapter="Bit Manipulation", topic="Reading a bit", kind="fill",
        title="Is bit i set?",
        prompt="Fill in the blank so `get_bit(num, i)` returns `True` when bit `i` of `num` is 1.",
        code=code("""
            def get_bit(num, i):
                return (____) != 0
        """),
        answer="num & (1 << i)", accepted=["(num >> i) & 1", "num >> i & 1", "(1 << i) & num"],
        tests=code("""
            assert get_bit(5, 0) is True
            assert get_bit(5, 1) is False
            assert get_bit(5, 2) is True
            assert get_bit(8, 3) is True
        """),
        hint="Build a mask with a single 1 in position i.",
        explanation="`1 << i` is a mask with only bit i set; `&` with it keeps that one bit. Shifting `num` right by i and masking with 1 works too.",
    ),
    dict(
        id="bm-03-xor-pattern", chapter="Bit Manipulation", topic="XOR tricks", kind="choice",
        title="Pick the pattern: the number without a twin",
        prompt="Every number in a list appears exactly twice except one. Find it in O(n) time and O(1) extra space.",
        options=[
            "XOR all the numbers together",
            "Count occurrences in a dict",
            "Sort, then compare neighbors",
            "Sum the list and divide by two",
        ],
        answer="XOR all the numbers together",
        hint="What is `x ^ x`? What is `x ^ 0`?",
        explanation="`x ^ x` is 0 and XOR is order-independent, so every pair cancels and only the single number is left. A dict works but uses O(n) space; sorting is O(n log n).",
    ),
    dict(
        id="bm-04-count-ones", chapter="Bit Manipulation", topic="Clearing the lowest bit", kind="write",
        title="Write count_ones",
        prompt="Write `count_ones(n)` that returns how many bits are 1 in a non-negative integer, without `bin()` or `bit_count()`.",
        answer=code("""
            def count_ones(n):
                count = 0
                while n:
                    n &= n - 1
                    count += 1
                return count
        """),
        tests=code("""
            assert count_ones(0) == 0
            assert count_ones(1) == 1
            assert count_ones(12) == 2
            assert count_ones(255) == 8
        """),
        hint="`n & (n - 1)` removes exactly one set bit.",
        explanation="Each `n &= n - 1` clears the lowest set bit, so the loop runs once per 1 bit. Checking `n & 1` and shifting right also works, but runs once per bit position.",
    ),
    dict(
        id="bm-05-power-of-two", chapter="Bit Manipulation", topic="Bit tricks", kind="choice",
        title="Power of two in O(1)",
        prompt="Which expression is `True` exactly when the positive integer `n` is a power of two?",
        options=["n % 2 == 0", "n & (n - 1) == 0", "n >> 1 == n // 2", "n ^ 1 == 0"],
        answer="n & (n - 1) == 0",
        hint="A power of two has exactly one bit set.",
        explanation="Clearing the lowest set bit of a power of two leaves 0. In Python, `&` binds tighter than `==`, so this reads as `(n & (n - 1)) == 0`. In C or Java you'd need the parentheses.",
    ),
    # ---------------------------------------------------------- Recursion and Dynamic Programming
    dict(
        id="rd-01-stairs-pattern", chapter="Recursion and Dynamic Programming", topic="Overlapping subproblems", kind="choice",
        title="Pick the pattern: ways to climb stairs",
        prompt="Count the ways to climb `n` stairs taking 1 or 2 steps at a time. Which approach fits?",
        options=[
            "Dynamic programming: ways(n) = ways(n - 1) + ways(n - 2)",
            "Greedy: always take 2 steps",
            "Binary search on n",
            "Two pointers",
        ],
        answer="Dynamic programming: ways(n) = ways(n - 1) + ways(n - 2)",
        hint="Your last step was either 1 stair or 2 stairs.",
        explanation="The answer for n builds on smaller answers that are reused many times, the signature of DP. With memoization or a loop it's O(n); plain recursion is O(2^n).",
    ),
    dict(
        id="rd-02-cache", chapter="Recursion and Dynamic Programming", topic="Memoization", kind="fill",
        title="One decorator from O(2^n) to O(n)",
        prompt="Fill in the decorator so repeated calls are remembered.",
        code=code("""
            from functools import cache

            @____
            def ways(n):
                if n <= 1:
                    return 1
                return ways(n - 1) + ways(n - 2)
        """),
        answer="cache", accepted=[],
        tests=code("""
            assert ways(30) == 1346269
            assert ways(0) == 1
        """),
        hint="It's already imported.",
        explanation="`@cache` stores each result by argument, so every `ways(k)` is computed once: O(n) instead of O(2^n). `@lru_cache(maxsize=None)` is the older spelling.",
    ),
    dict(
        id="rd-03-recursion", chapter="Recursion and Dynamic Programming", topic="Base cases", kind="predict",
        title="Building a list recursively",
        prompt="What does this print?",
        code=code("""
            def f(n):
                if n == 0:
                    return []
                return f(n - 1) + [n]

            print(f(3), len(f(0)))
        """),
        answer="[1, 2, 3] 0",
        hint="Unwind it: f(3) = f(2) + [3] = ...",
        explanation="f(0) is the base case, an empty list. Each level appends its own n after the smaller result, so f(3) is [1, 2, 3].",
    ),
    dict(
        id="rd-04-base-case-bug", chapter="Recursion and Dynamic Programming", topic="Base cases", kind="choice",
        title="Find the bug: a missing base case",
        prompt="What happens when you call `power(5, 0)`?",
        code=code("""
            def power(base, exp):
                if exp == 1:
                    return base
                return base * power(base, exp - 1)
        """),
        options=["It returns 1", "It returns 0", "It returns 5", "It recurses until RecursionError"],
        answer="It recurses until RecursionError",
        hint="Follow exp: 0, -1, -2, ...",
        explanation="exp starts at 0 and only goes down, so it never equals 1 and the recursion never stops. Use `if exp == 0: return 1` as the base case, which also handles exp == 1.",
    ),
    dict(
        id="rd-05-subsets-pattern", chapter="Recursion and Dynamic Programming", topic="Backtracking", kind="choice",
        title="Pick the pattern: all subsets",
        prompt="Generate every subset of a list of distinct numbers. Which approach fits, and how many subsets are there for n items?",
        options=[
            "Backtracking: include or skip each item, 2^n subsets",
            "Sliding window, n^2 subsets",
            "Sort and binary search, n log n subsets",
            "Heap, n subsets",
        ],
        answer="Backtracking: include or skip each item, 2^n subsets",
        hint="Each item is either in a subset or not.",
        explanation="Two choices per item gives 2^n subsets, so any approach is at least O(2^n). Backtracking makes the include-or-skip choice explicit and builds each subset once.",
    ),
    dict(
        id="rd-06-coins", chapter="Recursion and Dynamic Programming", topic="Bottom-up DP", kind="write",
        title="Write min_coins",
        prompt="Write `min_coins(coins, amount)` that returns the fewest coins that add up to `amount`, or -1 if it can't be done. You can use each coin value any number of times.",
        answer=code("""
            def min_coins(coins, amount):
                best = [0] + [float("inf")] * amount
                for total in range(1, amount + 1):
                    for coin in coins:
                        if coin <= total:
                            best[total] = min(best[total], best[total - coin] + 1)
                return best[amount] if best[amount] != float("inf") else -1
        """),
        tests=code("""
            assert min_coins([1, 2, 5], 11) == 3
            assert min_coins([2], 3) == -1
            assert min_coins([1], 0) == 0
            assert min_coins([1, 3, 4], 6) == 2
        """),
        hint="best[t] = 1 + the smallest best[t - coin]. Greedy fails for coins [1, 3, 4] and amount 6.",
        explanation="Bottom-up DP fills best[0..amount], each from smaller totals: O(amount × coins). Greedy (largest coin first) gives 4 + 1 + 1 for 6, but 3 + 3 is better.",
    ),
    # ---------------------------------------------------------- Sorting and Searching
    dict(
        id="ss-01-binary-search", chapter="Sorting and Searching", topic="Binary search", kind="fill",
        title="The binary search loop condition",
        prompt="Fill in the loop condition so this finds `target` in the sorted list `nums`, or returns -1.",
        code=code("""
            def binary_search(nums, target):
                lo, hi = 0, len(nums) - 1
                while ____:
                    mid = (lo + hi) // 2
                    if nums[mid] == target:
                        return mid
                    if nums[mid] < target:
                        lo = mid + 1
                    else:
                        hi = mid - 1
                return -1
        """),
        answer="lo <= hi", accepted=["hi >= lo"],
        tests=code("""
            assert binary_search([1, 3, 5, 7], 7) == 3
            assert binary_search([1, 3, 5, 7], 1) == 0
            assert binary_search([4], 4) == 0
            assert binary_search([1, 3], 2) == -1
            assert binary_search([], 1) == -1
        """),
        hint="With `hi = len(nums) - 1`, hi is a valid index. What if lo == hi?",
        explanation="`lo <= hi` keeps searching while one element is left. `lo < hi` would miss a one-element range, e.g. `binary_search([4], 4)` would return -1.",
    ),
    dict(
        id="ss-02-sort-key", chapter="Sorting and Searching", topic="Sorting with keys", kind="predict",
        title="Sorting by two keys",
        prompt="What does this print?",
        code=code("""
            people = [("ana", 31), ("bo", 25), ("cy", 31)]
            people.sort(key=lambda p: (-p[1], p[0]))
            print([name for name, _ in people])
        """),
        answer="['ana', 'cy', 'bo']",
        hint="The key sorts by age descending (note the minus), then name ascending.",
        explanation="Tuples compare element by element. `-p[1]` puts older people first, and ties on age fall back to the name. A key tuple is the Pythonic way to sort on several fields.",
    ),
    dict(
        id="ss-03-intervals-pattern", chapter="Sorting and Searching", topic="Sort then sweep", kind="choice",
        title="Pick the pattern: merge meeting times",
        prompt="Merge all overlapping meeting intervals like [1, 3], [2, 6], [8, 10]. Which approach fits?",
        options=[
            "Sort by start time, then sweep and extend the last merged interval",
            "Compare every pair of intervals",
            "Binary search for each interval",
            "Stack of end times without sorting",
        ],
        answer="Sort by start time, then sweep and extend the last merged interval",
        hint="Once sorted by start, an interval can only overlap the one just before it.",
        explanation="After sorting by start (O(n log n)), one pass merges each interval into the previous one if they overlap. Comparing every pair is O(n^2) and still needs repeated merging.",
    ),
    dict(
        id="ss-04-bisect", chapter="Sorting and Searching", topic="bisect", kind="predict",
        title="bisect_left vs bisect_right",
        prompt="What does this print?",
        code=code("""
            import bisect

            nums = [1, 3, 3, 5]
            print(bisect.bisect_left(nums, 3), bisect.bisect_right(nums, 3), bisect.bisect_left(nums, 4))
        """),
        answer="1 3 3",
        hint="Both return an insertion point. Left goes before equal items, right goes after them.",
        explanation="`bisect_left(nums, 3)` is 1, before the first 3. `bisect_right(nums, 3)` is 3, after the last 3. 4 would be inserted at index 3. Right minus left (3 - 1) counts the 3s in O(log n).",
    ),
    dict(
        id="ss-05-merge-intervals", chapter="Sorting and Searching", topic="Sort then sweep", kind="write",
        title="Write merge_intervals",
        prompt="Write `merge_intervals(intervals)` that merges overlapping `[start, end]` intervals and returns them sorted by start. Intervals that touch, like [1, 2] and [2, 3], count as overlapping.",
        answer=code("""
            def merge_intervals(intervals):
                merged = []
                for start, end in sorted(intervals):
                    if merged and start <= merged[-1][1]:
                        merged[-1][1] = max(merged[-1][1], end)
                    else:
                        merged.append([start, end])
                return merged
        """),
        tests=code("""
            assert merge_intervals([[1, 3], [2, 6], [8, 10]]) == [[1, 6], [8, 10]]
            assert merge_intervals([[1, 4], [2, 3]]) == [[1, 4]]
            assert merge_intervals([[5, 6], [1, 2], [2, 3]]) == [[1, 3], [5, 6]]
            assert merge_intervals([]) == []
        """),
        hint="Sort first. Then compare each start with the end of the last merged interval.",
        explanation="Sorting makes overlaps adjacent. Use `max` for the new end, since a later interval can sit entirely inside the previous one ([1, 4] and [2, 3]).",
    ),
]

FIELDS = ("id", "chapter", "topic", "kind", "title", "prompt", "code", "options", "answer", "accepted", "hint", "explanation")
CHAPTER_ORDER = [
    "Big O", "Arrays and Strings", "Linked Lists", "Stacks and Queues", "Trees and Graphs",
    "Bit Manipulation", "Recursion and Dynamic Programming", "Sorting and Searching",
]


def run(source: str) -> str:
    out = io.StringIO()
    with contextlib.redirect_stdout(out):
        exec(compile(source, "<exercise>", "exec"), {"__name__": "__exercise__"})
    return out.getvalue().strip()


def verify(ex: dict) -> list[str]:
    problems = []
    kind = ex["kind"]
    setup = ex.get("setup", "")
    try:
        if kind == "predict":
            got = run(ex["code"])
            if got != ex["answer"]:
                problems.append(f"prints {got!r}, answer says {ex['answer']!r}")
        elif kind == "fill":
            if ex["code"].count("____") != 1:
                problems.append("fill code must contain exactly one ____")
            for variant in [ex["answer"], *ex.get("accepted", [])]:
                run(setup + "\n" + ex["code"].replace("____", variant) + "\n" + ex["tests"])
        elif kind == "write":
            run(setup + "\n" + ex["answer"] + "\n" + ex["tests"])
        elif kind == "choice":
            opts = ex["options"]
            if ex["answer"] not in opts:
                problems.append("answer is not one of the options")
            if len(set(opts)) != len(opts):
                problems.append("duplicate options")
            if "code" in ex and "____" in ex["code"]:
                problems.append("choice code must not contain a blank")
        else:
            problems.append(f"unknown kind {kind}")
    except Exception as exc:  # noqa: BLE001 - report any failure
        problems.append(f"{type(exc).__name__}: {exc}")
    return problems


def main(out_path: str) -> None:
    ids = [ex["id"] for ex in EXERCISES]
    assert len(ids) == len(set(ids)), "duplicate ids"
    chapters = [ex["chapter"] for ex in EXERCISES]
    order = [CHAPTER_ORDER.index(c) for c in chapters]
    assert order == sorted(order), "exercises must follow CTCI chapter order"
    failed = 0
    for ex in EXERCISES:
        problems = verify(ex)
        if problems:
            failed += 1
            print(f"FAIL {ex['id']}: {'; '.join(problems)}")
    kinds = {k: sum(1 for ex in EXERCISES if ex["kind"] == k) for k in ("choice", "fill", "predict", "write")}
    print(f"{len(EXERCISES) - failed}/{len(EXERCISES)} verified  {kinds}")
    if failed:
        sys.exit(1)
    data = [{k: ex[k] for k in FIELDS if k in ex} for ex in EXERCISES]
    with open(out_path, "w") as f:
        json.dump(data, f, indent=2, ensure_ascii=False)
        f.write("\n")


if __name__ == "__main__":
    main(sys.argv[1])
